import type { QboChange, UndoBlock } from "@/lib/bank-feed/contracts";
import {
  ActionType,
  CorrectionStatus,
  LogActor,
  QboEntryField,
  Readiness,
  UndoBlockReason,
  UndoEffect,
  UndoOutcome,
} from "@/lib/bank-feed/enums";
import { formatDollars } from "@/lib/bank-feed/money";
import { addLog } from "./activity-log";
import { invalidState, requireCleared, requireClient } from "./guards";
import { LATENCY_MS } from "./demo-script";
import type { QboEntry, StoredTransaction } from "./state";
import { updateAfterDelay } from "./update-after-delay";

/** What differs between the entry Aqqrue posted and the one QuickBooks has now. */
function changesInQbo(transaction: StoredTransaction, entry: QboEntry): QboChange[] {
  const describe = (lines: StoredTransaction["splitLines"]) =>
    lines.map((l) => `${l.category} ${formatDollars(l.amount)}`).join(", ");
  const isSplit = transaction.proposedAction === ActionType.Split;
  const pairs: QboChange[] = [
    { field: QboEntryField.Vendor, posted: transaction.vendorName, current: entry.vendor },
    ...(isSplit
      ? []
      : [
          {
            field: QboEntryField.Category,
            posted: transaction.proposedCategory,
            current: entry.category,
          },
        ]),
    { field: QboEntryField.Memo, posted: transaction.memo, current: entry.memo },
    ...(isSplit
      ? [
          {
            field: QboEntryField.SplitLines,
            posted: describe(transaction.splitLines),
            current: describe(entry.splitLines),
          },
        ]
      : []),
  ];
  return pairs.filter((pair) => pair.posted !== pair.current);
}

/** Why QuickBooks' current state rules an undo out, or null. A lock outranks an edit. */
export function findUndoBlock(transaction: StoredTransaction): UndoBlock | null {
  if (
    transaction.correction?.status === CorrectionStatus.Posted &&
    transaction.correction.qboEntryId
  ) {
    return { reason: UndoBlockReason.Corrected, entryId: transaction.correction.qboEntryId };
  }
  const entry = transaction.qboEntry;
  if (entry?.reconciledThrough) {
    return { reason: UndoBlockReason.Reconciled, statementEndDate: entry.reconciledThrough };
  }
  const { closedThrough } = requireClient(transaction.clientId);
  if (closedThrough && transaction.date <= closedThrough)
    return { reason: UndoBlockReason.PeriodClosed, closedThrough };

  // Undoing a match leaves the entry alone, so edits to it don't matter.
  if (
    entry &&
    transaction.proposedAction !== ActionType.Match &&
    entry.syncToken !== transaction.postedSyncToken
  ) {
    return {
      reason: UndoBlockReason.EditedInQbo,
      syncToken: entry.syncToken,
      editedBy: entry.editedBy,
      editedAt: entry.editedAt,
      changes: changesInQbo(transaction, entry),
    };
  }
  return null;
}

function describeBlock(block: UndoBlock) {
  switch (block.reason) {
    case UndoBlockReason.Reconciled:
      return `Reconciled on the statement ending ${block.statementEndDate}.`;
    case UndoBlockReason.PeriodClosed:
      return `Books are closed through ${block.closedThrough}.`;
    case UndoBlockReason.Corrected:
      return `Already corrected by ${block.entryId}.`;
    case UndoBlockReason.EditedInQbo:
      return `${block.editedBy} edited the entry after Aqqrue posted it.`;
  }
}

/**
 * Re-reads the QuickBooks entry, then undoes it or stores why not. `overwriteSyncToken` allows
 * discarding the edits in that version, never a lock and never edits made since.
 */
export function undoTransaction(id: string, overwriteSyncToken?: string) {
  return updateAfterDelay(LATENCY_MS.undo, (state) => {
    const transaction = requireCleared(state, id);
    const block = findUndoBlock(transaction);
    const overwrite =
      block?.reason === UndoBlockReason.EditedInQbo && block.syncToken === overwriteSyncToken;
    if (block && !overwrite) {
      transaction.undoBlock = block;
      addLog(state, {
        clientId: transaction.clientId,
        actor: LogActor.QboApi,
        title: `Undo Stopped (${transaction.cleanMerchant})`,
        detail: `${describeBlock(block)} Nothing was changed in QuickBooks.`,
      });
      const outcome =
        block.reason === UndoBlockReason.EditedInQbo
          ? UndoOutcome.EditedInQbo
          : UndoOutcome.Blocked;
      return { outcome, effect: null, transaction: transaction } as const;
    }

    const effect =
      transaction.proposedAction === ActionType.Match
        ? UndoEffect.MatchRemoved
        : UndoEffect.EntryVoided;
    addLog(state, {
      clientId: transaction.clientId,
      actor: LogActor.QboApi,
      title: `Confirmed QBO Undo (${transaction.cleanMerchant})`,
      detail:
        effect === UndoEffect.MatchRemoved
          ? `Bank row unmatched. ${transaction.qboEntryId} was left unchanged.`
          : `Bank row unmatched and ${transaction.qboEntryId} voided${
              overwrite ? `, including edits by ${block.editedBy}` : ""
            }.`,
    });
    transaction.readiness = Readiness.Ready;
    transaction.qboEntryId = null;
    transaction.qboBankRowCleared = false;
    transaction.qboCheckStatus = null;
    transaction.qboSyncNote = null;
    transaction.qboEntry = null;
    transaction.postedSyncToken = null;
    transaction.undoBlock = null;
    transaction.correction = null;
    return { outcome: UndoOutcome.Undone, effect, transaction: transaction } as const;
  });
}

export function acceptQboVersion(id: string, syncToken: string) {
  return updateAfterDelay(LATENCY_MS.recheck, (state) => {
    const transaction = requireCleared(state, id);
    const entry = transaction.qboEntry;
    if (!entry || transaction.undoBlock?.reason !== UndoBlockReason.EditedInQbo) {
      throw invalidState("There are no QuickBooks edits to accept.");
    }
    if (entry.syncToken !== syncToken) {
      transaction.undoBlock = findUndoBlock(transaction);
      return { accepted: false, transaction: transaction };
    }
    transaction.vendorName = entry.vendor;
    transaction.proposedCategory = entry.category;
    transaction.memo = entry.memo;
    transaction.splitLines = structuredClone(entry.splitLines);
    transaction.postedSyncToken = entry.syncToken;
    transaction.undoBlock = null;
    transaction.qboSyncNote = `Updated to match edits by ${entry.editedBy} in QuickBooks.`;
    addLog(state, {
      clientId: transaction.clientId,
      actor: LogActor.Accountant,
      title: `Kept QuickBooks Version (${transaction.cleanMerchant})`,
      detail: `Copied edits by ${entry.editedBy} to Aqqrue. ${transaction.qboEntryId} stays cleared.`,
    });
    return { accepted: true, transaction: transaction };
  });
}
