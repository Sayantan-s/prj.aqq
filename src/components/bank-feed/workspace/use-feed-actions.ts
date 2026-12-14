import type { ButtonState } from "@/components/motion/button/stateful";
import type { ToastInput } from "@/components/motion/animated-toast-stack";
import { SaveTiming, UndoOutcome } from "@/lib/bank-feed/enums";
import type { BankFeedActions, UndoActions } from "../bank-feed-actions";
import type { BankFeed } from "../data/use-bank-feed";
import {
  clusterEditedToast,
  correctionPostedToast,
  matchFinishedToast,
  pulledToast,
  qboVersionToast,
  recheckedToast,
  reportAttachedToast,
  toastId,
  undoneToast,
  undoStoppedToast,
} from "./toasts";
import { useApproval } from "./use-approval";

export interface FeedActionDeps {
  feed: BankFeed;
  clientId: string;
  openRow: {
    /** The row the inspector is showing, if it is open. */
    openId: string | null;
    open: (clientId: string, transactionId: string) => void;
    close: () => void;
  };
  toaster: { show: (toast: ToastInput) => unknown; dismiss: (id: string) => void };
  askClient: (transactionId: string) => void;
  showTable: () => void;
  showNewRows: (clientId: string, accountId: string, transactionIds: string[]) => void;
}

/** What the screens can do to the feed, with each result reported as a toast. */
export function useFeedActions(deps: FeedActionDeps): {
  actions: BankFeedActions;
  batchState: ButtonState;
} {
  const { feed, clientId, openRow, toaster, askClient, showTable, showNewRows } = deps;
  const { batchState, approve, approveBatch } = useApproval(deps);

  const actions: BankFeedActions = {
    openTransaction: (id) => openRow.open(clientId, id),
    askClient,
    showTable,
    edit: feed.edit,
    editCluster: (ids, patch, merchant) => {
      for (const id of ids) feed.edit(id, patch, SaveTiming.Now);
      // The row the edit came from already has it.
      toaster.show(clusterEditedToast(ids.length + 1, merchant, patch.proposedCategory));
    },
    approve,
    approveBatch,

    finishMatch: async (id) => {
      const transaction = await feed.finishMatch(id);
      if (!transaction) return false;
      toaster.dismiss(toastId.matchPending(id));
      toaster.show(matchFinishedToast(transaction));
      openRow.close();
      return true;
    },
    recheck: async (id) => {
      const transaction = await feed.recheck(id);
      if (!transaction) return false;
      toaster.show(recheckedToast(transaction));
      openRow.close();
      return true;
    },
    attachPayrollReport: async (id) => {
      const transaction = await feed.attachReport(id);
      if (transaction) toaster.show(reportAttachedToast(transaction));
    },
    pullAccount: async (accountId) => {
      const { account, recoveredTransactions } = await feed.pull(accountId);
      const newIds = recoveredTransactions.map((transaction) => transaction.id);
      const viewNewRows = () => {
        toaster.dismiss(toastId.pull(clientId, accountId));
        showNewRows(clientId, accountId, newIds);
      };
      toaster.show(pulledToast(account, newIds.length, viewNewRows));
    },
    ...createUndoActions(deps),
  };

  return { actions, batchState };
}

function createUndoActions({ feed, clientId, openRow, toaster }: FeedActionDeps): UndoActions {
  return {
    undo: async (id, overwriteSyncToken) => {
      const result = await feed.undo(id, overwriteSyncToken);
      if (!result) return;
      if (result.outcome === UndoOutcome.Undone) {
        toaster.show(undoneToast(result.effect));
        return;
      }
      // The drawer already shows the reason, and a toast would cover its buttons.
      if (openRow.openId === id) return;
      toaster.show(undoStoppedToast(result, () => openRow.open(clientId, id)));
    },
    acceptQboVersion: async (id, syncToken) => {
      const result = await feed.acceptQboVersion(id, syncToken);
      if (result) toaster.show(qboVersionToast(result.accepted, result.transaction));
    },
    saveCorrection: feed.saveCorrection,
    discardCorrection: feed.discardCorrection,
    approveCorrection: async (id) => {
      const transaction = await feed.approveCorrection(id);
      if (transaction?.correction) toaster.show(correctionPostedToast(transaction.correction));
    },
  };
}
