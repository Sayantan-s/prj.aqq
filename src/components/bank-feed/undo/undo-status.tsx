import { FilePenLine, Lock } from "lucide-react";
import type { UndoBlock } from "@/lib/api";
import { CorrectionStatus, UndoBlockReason } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";

const BLOCK_LABELS: Record<UndoBlockReason, string> = {
  [UndoBlockReason.Reconciled]: "Reconciled",
  [UndoBlockReason.PeriodClosed]: "Period Closed",
  [UndoBlockReason.EditedInQbo]: "Edited in QBO",
  [UndoBlockReason.Corrected]: "Corrected",
};

type BlockOf<Reason extends UndoBlockReason> = Extract<UndoBlock, { reason: Reason }>;
export type EditedBlock = BlockOf<typeof UndoBlockReason.EditedInQbo>;
export type LockedBlock =
  | BlockOf<typeof UndoBlockReason.Reconciled>
  | BlockOf<typeof UndoBlockReason.PeriodClosed>;

/** QuickBooks won't let the entry change, so only a separate correction can fix it. */
export const isLocked = (block: UndoBlock | null): block is LockedBlock =>
  block?.reason === UndoBlockReason.Reconciled || block?.reason === UndoBlockReason.PeriodClosed;

/** Where a cleared row's undo stands, in a word or two. Null when nothing has stopped it. */
export function undoStatus({ correction, undoBlock }: FeedRow) {
  if (correction?.status === CorrectionStatus.Draft) return "Correction Drafted";
  return undoBlock && BLOCK_LABELS[undoBlock.reason];
}

/** The icon that goes with `undoStatus`. */
export function UndoStatusIcon({ transaction }: { transaction: FeedRow }) {
  const Icon = isLocked(transaction.undoBlock) && !transaction.correction ? Lock : FilePenLine;
  return <Icon className="size-3 shrink-0" />;
}
