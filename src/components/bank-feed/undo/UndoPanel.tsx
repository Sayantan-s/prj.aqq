"use client";

import { CheckCircle2, FilePenLine } from "lucide-react";
import { ActionType, UndoBlockReason } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { useBankFeedActions } from "../bank-feed-actions";
import { EditedInQbo } from "./EditedInQbo";
import { UndoRow } from "./HoldToUndo";
import { JournalLines } from "./JournalLines";
import { LockedInQbo } from "./LockedInQbo";
import { PanelTitle } from "./PanelTitle";
import { isLocked } from "./undo-status";

/** A cleared row: what QuickBooks holds, and every safe way to take it back or correct it. */
export function UndoPanel({ transaction }: { transaction: FeedRow }) {
  const { undo } = useBankFeedActions();
  const block = transaction.undoBlock;

  return (
    <div className="space-y-3">
      <div className="space-y-3 rounded-xl border border-emerald-300 bg-emerald-50/60 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
        <div className="flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
          <div>
            <p className="text-xs font-semibold text-foreground">
              Synced &amp; Cleared in QuickBooks ({transaction.qboEntryId})
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {transaction.qboSyncNote ?? 'Moved from QBO "For Review" to "Categorized".'}
            </p>
          </div>
        </div>

        {!block && (
          <UndoRow
            transaction={transaction}
            label="Hold to Undo in QBO"
            onHold={() => void undo(transaction.id)}
          >
            {transaction.proposedAction === ActionType.Match
              ? `Aqqrue checks QuickBooks first, then unmatches the bank row. ${transaction.qboEntryId} itself is left alone.`
              : `Aqqrue checks QuickBooks first, then unmatches the bank row and voids ${transaction.qboEntryId}.`}
          </UndoRow>
        )}
      </div>

      {block?.reason === UndoBlockReason.EditedInQbo && (
        <EditedInQbo transaction={transaction} block={block} />
      )}
      {isLocked(block) && <LockedInQbo transaction={transaction} block={block} />}
      {block?.reason === UndoBlockReason.Corrected && transaction.correction && (
        <div className="space-y-3 rounded-xl border border-border bg-card/60 p-4">
          <PanelTitle icon={<FilePenLine className="size-4 text-primary" />}>
            Corrected by {block.entryId}
          </PanelTitle>
          <JournalLines transaction={transaction} correction={transaction.correction} />
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            The original entry is unchanged. Undoing it now would count the correction twice.
          </p>
        </div>
      )}
    </div>
  );
}
