import { LogActor, QboCheckStatus, Readiness } from "@/lib/bank-feed/enums";
import { addLog } from "./activity-log";
import { markCleared } from "./approval";
import { invalidState, requireTransaction } from "./guards";
import { LATENCY_MS } from "./demo-script";
import { updateAfterDelay } from "./update-after-delay";

/* Finishes a post that stopped half-way. Both paths reuse the entry QuickBooks already has. */

export function finishMatch(id: string) {
  return updateAfterDelay(LATENCY_MS.finishMatch, (state) => {
    const transaction = requireTransaction(state, id);
    if (
      transaction.readiness !== Readiness.MatchPending ||
      transaction.qboCheckStatus !== QboCheckStatus.MatchFailed
    ) {
      throw invalidState("This row has no failed match to finish.");
    }
    transaction.faultTriggerOnApprove = null;
    markCleared(
      transaction,
      `Matched existing ${transaction.qboEntryId} to bank row (no duplicate created).`,
    );
    addLog(state, {
      clientId: transaction.clientId,
      actor: LogActor.QboApi,
      title: `Recovery Match Completed (${transaction.qboEntryId})`,
      detail: "Linked bank-feed row to existing entry without creating a duplicate.",
    });
    return transaction;
  });
}

export function recheckTransaction(id: string) {
  return updateAfterDelay(LATENCY_MS.recheck, (state) => {
    const transaction = requireTransaction(state, id);
    if (
      transaction.readiness !== Readiness.MatchPending ||
      transaction.qboCheckStatus !== QboCheckStatus.UnconfirmedTimeout
    ) {
      throw invalidState("This row has no unconfirmed post to re-check.");
    }
    markCleared(
      transaction,
      `QBO re-check confirmed ${transaction.qboEntryId} cleared to Categorized.`,
    );
    addLog(state, {
      clientId: transaction.clientId,
      actor: LogActor.QboApi,
      title: `QBO Clearance Verified (${transaction.qboEntryId})`,
      detail: `Confirmed ${transaction.cleanMerchant} already moved to Categorized; avoided duplicate post.`,
    });
    return transaction;
  });
}
