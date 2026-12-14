import { toCents } from "@/lib/bank-feed/contracts";
import {
  ActionType,
  ApprovalOutcome,
  ErrorCode,
  LogActor,
  QboCheckStatus,
  Readiness,
} from "@/lib/bank-feed/enums";
import { formatDollars } from "@/lib/bank-feed/money";
import { ApiException } from "../errors";
import { addLog } from "./activity-log";
import { requireClient, requireTransaction } from "./guards";
import { LATENCY_MS } from "./demo-script";
import { InjectedFault } from "./seed/types";
import { type DemoState, newQboEntry, type StoredTransaction } from "./state";
import { updateAfterDelay } from "./update-after-delay";

function approvalProblem(
  transaction: StoredTransaction,
): { code: ErrorCode; message: string } | null {
  if (
    transaction.readiness !== Readiness.Ready &&
    transaction.readiness !== Readiness.ClientReplied
  ) {
    return {
      code: ErrorCode.InvalidState,
      message: `${transaction.cleanMerchant} isn't ready to approve.`,
    };
  }
  if (transaction.proposedAction === ActionType.Match && !transaction.selectedMatchId) {
    return {
      code: ErrorCode.MatchNotSelected,
      message: `Choose a match for ${transaction.cleanMerchant}.`,
    };
  }
  if (transaction.proposedAction === ActionType.Split) {
    if (
      (transaction.savedTask && !transaction.reportAttached) ||
      transaction.splitLines.length === 0
    ) {
      return {
        code: ErrorCode.ReportRequired,
        message: `${transaction.cleanMerchant} needs its report or split lines first.`,
      };
    }
    const total = transaction.splitLines.reduce((sum, line) => sum + toCents(line.amount), 0);
    if (total !== toCents(Math.abs(transaction.amount))) {
      return {
        code: ErrorCode.SplitUnbalanced,
        message: `Lines total ${formatDollars(total / 100)}; the bank amount is ${formatDollars(transaction.amount)}.`,
      };
    }
  }
  return null;
}

/** Highest priority first, for choosing the top-level code when rows fail differently. */
const APPROVAL_CODES: ErrorCode[] = [
  ErrorCode.InvalidState,
  ErrorCode.MatchNotSelected,
  ErrorCode.ReportRequired,
  ErrorCode.SplitUnbalanced,
];

function requireApprovable(rows: StoredTransaction[]) {
  const details = rows.flatMap((transaction) => {
    const problem = approvalProblem(transaction);
    return problem ? [{ ...problem, path: null, transactionId: transaction.id }] : [];
  });
  if (details.length === 0) return;
  const code = APPROVAL_CODES.find((c) => details.some((d) => d.code === c)) ?? details[0].code;
  throw new ApiException(
    code,
    details.length === 1
      ? details[0].message
      : `${details.length} rows can't be approved yet. Nothing was posted.`,
    details,
  );
}

function postToQuickBooks(state: DemoState, transaction: StoredTransaction) {
  const match =
    transaction.proposedAction === ActionType.Match
      ? transaction.matchCandidates.find((c) => c.id === transaction.selectedMatchId)
      : undefined;
  // A match links to an entry QuickBooks already has; only other actions create one.
  transaction.qboEntryId =
    match?.qboRef ??
    `QBO-${transaction.proposedAction === ActionType.Split ? "SPL" : "EXP"}-#${state.nextQboEntryNumber++}`;
  transaction.qboEntry = newQboEntry(transaction, new Date().toISOString());
  transaction.postedSyncToken = transaction.qboEntry.syncToken;
  transaction.suggestedForBulk = false;
  transaction.unreadReplies = 0;

  if (transaction.faultTriggerOnApprove === InjectedFault.PartialMatchFail) {
    transaction.readiness = Readiness.MatchPending;
    transaction.qboBankRowCleared = false;
    transaction.qboCheckStatus = QboCheckStatus.MatchFailed;
    transaction.qboSyncNote = match
      ? `${transaction.qboEntryId} already exists, but the bank-feed match failed.`
      : `${transaction.qboEntryId} created in QBO, bank-feed match failed.`;
    return ApprovalOutcome.MatchPending;
  }
  markCleared(
    transaction,
    match
      ? `Matched to ${match.qboRef} & moved to Categorized.`
      : "Created in QBO & moved bank row to Categorized.",
  );
  return ApprovalOutcome.Cleared;
}

export function markCleared(transaction: StoredTransaction, note: string) {
  transaction.readiness = Readiness.Cleared;
  transaction.qboBankRowCleared = true;
  transaction.qboCheckStatus = QboCheckStatus.Verified;
  transaction.qboSyncNote = note;
}

export function approveTransactions(clientId: string, ids: string[]) {
  requireClient(clientId);
  return updateAfterDelay(LATENCY_MS.approve, (state) => {
    const rows = ids.map((id) => {
      const transaction = requireTransaction(state, id);
      if (transaction.clientId !== clientId) {
        throw new ApiException(
          ErrorCode.NotFound,
          `Transaction "${id}" was not found for this client.`,
        );
      }
      return transaction;
    });
    requireApprovable(rows);

    const results = rows.map((transaction) => ({
      transactionId: transaction.id,
      outcome: postToQuickBooks(state, transaction),
      transaction,
    }));
    const pending = results.filter((r) => r.outcome === ApprovalOutcome.MatchPending);
    const clearedCount = results.length - pending.length;

    if (pending.length > 0) {
      const names = pending.map(
        (r) => `${r.transaction.cleanMerchant} ${r.transaction.qboEntryId}`,
      );
      addLog(state, {
        clientId,
        actor: LogActor.Fault,
        title: `Partial QBO Result (${clearedCount} cleared, ${pending.length} match pending)`,
        detail: `${clearedCount} row(s) moved to Categorized. Bank-feed match failed for ${names.join(", ")}.`,
      });
    } else {
      addLog(state, {
        clientId,
        actor: LogActor.QboApi,
        title: `Synced ${clearedCount} row(s) to QuickBooks`,
        detail: `Confirmed ${clearedCount} row(s) moved from For Review → Categorized.`,
      });
    }
    return { clearedCount, matchPendingCount: pending.length, results };
  });
}
