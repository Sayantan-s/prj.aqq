import type { ToastInput } from "@/components/motion/animated-toast-stack";
import type {
  Account,
  ApiFailure,
  Correction,
  IncomingMessage,
  Transaction,
  UndoResult,
} from "@/lib/api";
import { parseContact } from "@/lib/bank-feed/contact";
import { UndoEffect, UndoOutcome } from "@/lib/bank-feed/enums";
import { isServerError } from "@/lib/bank-feed/error-status";
import { formatDollars } from "@/lib/bank-feed/money";

/** Toasts about a row, which go once the row has been opened or dealt with. */
export const toastId = {
  reply: (transactionId: string) => `reply-${transactionId}`,
  matchPending: (transactionId: string) => `match-${transactionId}`,
  undo: (transactionId: string) => `undo-${transactionId}`,
  pull: (clientId: string, accountId: string) => `pull-${clientId}-${accountId}`,
};

const LONG_MS = 8_000;
const WITH_ACTION_MS = 10_000;
const UNTIL_DISMISSED = 0;

type OnClick = () => void;

export const failureToast = ({ error, requestId }: ApiFailure): ToastInput => ({
  status: "error",
  title: error.message,
  // Only worth quoting when the server broke; otherwise the message says it all.
  description: isServerError(error.code) ? `Reference: ${requestId}` : undefined,
  duration: LONG_MS,
});

export const replyToast = (
  { clientId, clientName, merchant, message, transactionId }: IncomingMessage,
  activeClientId: string,
  onOpenChat: OnClick | undefined,
): ToastInput => ({
  id: toastId.reply(transactionId),
  status: "info",
  title: `${parseContact(message.senderName).name} replied on ${merchant}`,
  description: clientId === activeClientId ? message.text : `${clientName}: ${message.text}`,
  duration: WITH_ACTION_MS,
  action: onOpenChat && { label: "Open chat", onClick: onOpenChat },
});

export const pulledToast = (
  account: Account,
  recoveredCount: number,
  onViewNewRows: OnClick,
): ToastInput => ({
  id: toastId.pull(account.clientId, account.id),
  status: "success",
  title: `${account.name} synced (${account.aqqruePulledCount}/${account.qboForReviewCount})`,
  ...(recoveredCount === 0
    ? { description: "QuickBooks has no new rows." }
    : {
        description: `Recovered ${recoveredCount} missing row(s). Your in-progress edits were kept.`,
        duration: WITH_ACTION_MS,
        action: {
          label: recoveredCount === 1 ? "View new row" : `View ${recoveredCount} new rows`,
          onClick: onViewNewRows,
        },
      }),
});

export const clearedToast = (count: number): ToastInput => ({
  status: "success",
  title: `Cleared ${count} row(s) in QuickBooks`,
  description: 'Verified moved from QBO "For Review" → "Categorized".',
});

export const matchPendingToast = (
  { clearedCount, matchPendingCount }: { clearedCount: number; matchPendingCount: number },
  { id, cleanMerchant, qboEntryId }: Transaction,
  onFinish: OnClick,
): ToastInput => ({
  id: toastId.matchPending(id),
  status: "error",
  title: `${clearedCount} cleared · ${matchPendingCount} QBO match pending`,
  description: `${cleanMerchant} ${qboEntryId} is in QuickBooks, but its bank row didn't clear. Finish matching without recreating.`,
  duration: UNTIL_DISMISSED,
  action: { label: "Finish Match →", onClick: onFinish },
});

export const matchFinishedToast = ({ cleanMerchant, qboEntryId }: Transaction): ToastInput => ({
  status: "success",
  title: "Bank-feed match completed",
  description: `${cleanMerchant} linked to ${qboEntryId} and moved to Categorized.`,
});

export const recheckedToast = ({ qboEntryId }: Transaction): ToastInput => ({
  status: "success",
  title: "QBO clearance confirmed",
  description: `${qboEntryId} is verified in QBO Categorized (no duplicate posted).`,
});

export const undoneToast = (effect: UndoEffect | null): ToastInput => ({
  status: "info",
  title: "Undo confirmed by QuickBooks",
  description:
    effect === UndoEffect.MatchRemoved
      ? "Bank row unmatched; the existing QuickBooks entry was left alone. Returned to Ready."
      : "Bank row unmatched and entry voided in QBO. Returned to Ready.",
});

export const undoStoppedToast = (
  { outcome, transaction: { id, cleanMerchant, qboEntryId } }: UndoResult,
  onReview: OnClick,
): ToastInput => ({
  id: toastId.undo(id),
  status: "error",
  title: `${cleanMerchant} wasn't undone`,
  description:
    outcome === UndoOutcome.EditedInQbo
      ? `${qboEntryId} was edited in QuickBooks. Review the changes first.`
      : `${qboEntryId} is locked in QuickBooks. Nothing was changed.`,
  duration: LONG_MS,
  action: { label: "Review →", onClick: onReview },
});

export const qboVersionToast = (accepted: boolean, { cleanMerchant }: Transaction): ToastInput =>
  accepted
    ? {
        status: "success",
        title: "Kept the QuickBooks version",
        description: `${cleanMerchant} now matches QuickBooks and stays cleared.`,
      }
    : {
        status: "error",
        title: "QuickBooks changed again",
        description: "Nothing was updated. Review the latest changes.",
      };

export const correctionPostedToast = ({
  qboEntryId,
  amount,
  toCategory,
}: Correction): ToastInput => ({
  status: "success",
  title: `Correction posted (${qboEntryId})`,
  description: `${formatDollars(amount)} moved to ${toCategory}. The original entry is unchanged.`,
});

export const reportAttachedToast = ({
  cleanMerchant,
  splitLines,
  amount,
}: Transaction): ToastInput => ({
  status: "success",
  title: `${cleanMerchant} CSV parsed via Saved Task`,
  description: `${splitLines.length} split lines balanced (${formatDollars(amount)}). Ready to approve & sync.`,
});

export const clusterEditedToast = (count: number, merchant: string, category = ""): ToastInput => ({
  status: "success",
  title: `Updated ${count} ${merchant} rows`,
  description: `Applied category "${category}" across the cluster.`,
});

export const demoResetToast: ToastInput = {
  status: "info",
  title: "Demo reset",
  description: "Restored initial QuickBooks & client scenarios.",
};
