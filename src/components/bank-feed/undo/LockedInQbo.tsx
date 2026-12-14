"use client";

import { FilePenLine, Lock } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/motion/button/base";
import { ActionType, UndoBlockReason } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { useBankFeedActions } from "../bank-feed-actions";
import { CorrectionForm } from "./CorrectionForm";
import { DraftCorrection } from "./DraftCorrection";
import { formatFullDate } from "./format-full-date";
import { UndoRow } from "./HoldToUndo";
import { PanelTitle } from "./PanelTitle";
import type { LockedBlock } from "./undo-status";

/** The entry is reconciled or in a closed period, so it can only be corrected separately. */
export function LockedInQbo({ transaction, block }: { transaction: FeedRow; block: LockedBlock }) {
  const { undo } = useBankFeedActions();
  const [editing, setEditing] = useState(false);
  const draft = transaction.correction;

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card/60 p-4">
      <div>
        <PanelTitle icon={<Lock className="size-4 shrink-0 text-muted-foreground" />}>
          {block.reason === UndoBlockReason.Reconciled
            ? "Can't undo: already reconciled"
            : "Can't undo: this period is closed"}
        </PanelTitle>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
          {block.reason === UndoBlockReason.Reconciled
            ? `${transaction.qboEntryId} is on the statement ending ${formatFullDate(block.statementEndDate)}. Undoing it would break that reconciliation.`
            : `${transaction.qboEntryId} is dated ${formatFullDate(transaction.date)} and the books are closed through ${formatFullDate(block.closedThrough)}. Undoing it would change finished financials.`}{" "}
          Nothing was changed.
        </p>
      </div>

      {transaction.proposedAction !== ActionType.Categorize ? (
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          If it is wrong, correct this{" "}
          {transaction.proposedAction === ActionType.Match ? "match" : "split"} in QuickBooks.
        </p>
      ) : editing ? (
        <CorrectionForm transaction={transaction} onClose={() => setEditing(false)} />
      ) : draft ? (
        <DraftCorrection
          transaction={transaction}
          correction={draft}
          onEdit={() => setEditing(true)}
        />
      ) : (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setEditing(true)}
          className="h-9 rounded-lg"
        >
          <FilePenLine className="size-3.5" />
          Correct in Open Period
        </Button>
      )}

      {!editing && !draft && (
        <UndoRow
          transaction={transaction}
          label="Hold to Try Again"
          onHold={() => void undo(transaction.id)}
        >
          Reopened it in QuickBooks? Try again. Aqqrue checks before it changes anything.
        </UndoRow>
      )}
    </div>
  );
}
