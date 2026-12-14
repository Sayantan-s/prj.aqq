import {
  ActionType,
  Category,
  CorrectionStatus,
  ErrorCode,
  LogActor,
  UndoBlockReason,
} from "@/lib/bank-feed/enums";
import { formatDollars } from "@/lib/bank-feed/money";
import { ApiException } from "../errors";
import { addLog } from "./activity-log";
import { invalidState, requireCleared, requireTransaction } from "./guards";
import { LATENCY_MS } from "./demo-script";
import type { DemoState } from "./state";
import { store } from "./store";
import { findUndoBlock } from "./undo";
import { updateAfterDelay } from "./update-after-delay";

/** YYYY-MM-DD in the server's time zone, not UTC, so a late-night entry isn't dated a day off. */
const today = () => new Date().toLocaleDateString("en-CA");

/**
 * The bank money really moved, so a correction only moves the amount between categories. It never
 * touches the bank account or the locked entry.
 */
export function saveCorrection(
  id: string,
  { toCategory, memo }: { toCategory: Category; memo: string },
) {
  return store.update((state) => {
    const transaction = requireCleared(state, id);
    const block = findUndoBlock(transaction);
    if (
      block?.reason !== UndoBlockReason.Reconciled &&
      block?.reason !== UndoBlockReason.PeriodClosed
    ) {
      throw invalidState("Only a transaction locked in QuickBooks needs a correction.");
    }
    if (transaction.proposedAction !== ActionType.Categorize || !transaction.qboEntry) {
      throw invalidState("Correct splits and matched entries in QuickBooks.");
    }
    if (toCategory === transaction.qboEntry.category) {
      throw new ApiException(ErrorCode.InvalidRequest, `It is already under ${toCategory}.`);
    }
    transaction.undoBlock = block;
    transaction.correction = {
      status: CorrectionStatus.Draft,
      date: today(),
      fromCategory: transaction.qboEntry.category,
      toCategory,
      memo,
      amount: Math.abs(transaction.amount),
      qboEntryId: null,
    };
    return transaction;
  });
}

function requireDraft(state: DemoState, id: string) {
  const transaction = requireTransaction(state, id);
  if (transaction.correction?.status !== CorrectionStatus.Draft)
    throw invalidState("There is no draft correction.");
  return { transaction, draft: transaction.correction };
}

export function discardCorrection(id: string) {
  return store.update((state) => {
    const { transaction } = requireDraft(state, id);
    transaction.correction = null;
    return transaction;
  });
}

export function approveCorrection(id: string) {
  return updateAfterDelay(LATENCY_MS.approve, (state) => {
    const { transaction, draft } = requireDraft(state, id);
    if (transaction.qboEntry?.category !== draft.fromCategory) {
      throw invalidState(
        "The entry's category changed in QuickBooks. Discard this draft and redo it.",
      );
    }
    const entryId = `QBO-JE-#${state.nextQboEntryNumber++}`;
    transaction.correction = {
      ...draft,
      status: CorrectionStatus.Posted,
      date: today(),
      qboEntryId: entryId,
    };
    transaction.undoBlock = { reason: UndoBlockReason.Corrected, entryId };
    addLog(state, {
      clientId: transaction.clientId,
      actor: LogActor.QboApi,
      title: `Correction Posted (${entryId})`,
      detail: `Moved ${formatDollars(draft.amount)} from ${draft.fromCategory} to ${draft.toCategory} for ${transaction.cleanMerchant}. ${transaction.qboEntryId} was left unchanged.`,
    });
    return transaction;
  });
}
