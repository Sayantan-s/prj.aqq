"use client";

import { Undo2 } from "lucide-react";
import { AnimatedBadge } from "@/components/motion/animated-badge";
import { HoldButton } from "@/components/shared/HoldButton";
import { InFlightStatus } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { formatSignedMoney } from "@/lib/bank-feed/money";
import { useBankFeedActions } from "../bank-feed-actions";
import { undoStatus, UndoStatusIcon } from "../undo/undo-status";

export function ClearedDockRow({
  transaction,
  onOpen,
}: {
  transaction: FeedRow;
  onOpen: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors duration-150 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-card/60">
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-xs font-semibold text-foreground">
            {transaction.cleanMerchant}
          </span>
          <span className="font-mono text-[10px] text-primary">{transaction.qboEntryId}</span>
        </div>
        <p className="truncate text-[11px] text-muted-foreground">
          {formatSignedMoney(transaction.amount)} · {transaction.qboSyncNote}
        </p>
      </button>

      {/* One width for every state, so the row text never moves. */}
      <div className="flex w-[136px] shrink-0 justify-center">
        <UndoControl transaction={transaction} onOpen={onOpen} />
      </div>
    </div>
  );
}

/** Undoes the row, or leads to the reason the last try was stopped. */
function UndoControl({ transaction, onOpen }: { transaction: FeedRow; onOpen: () => void }) {
  const { undo } = useBankFeedActions();
  const status = undoStatus(transaction);

  if (transaction.readiness === InFlightStatus.Undoing) {
    return (
      <AnimatedBadge status="loading" size="sm">
        Checking QBO
      </AnimatedBadge>
    );
  }
  if (status) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className="inline-flex h-7 w-full press items-center justify-center gap-1 rounded-lg border border-border bg-background text-[11px] font-medium text-foreground hover:bg-card"
      >
        <UndoStatusIcon transaction={transaction} />
        {status}
      </button>
    );
  }
  return (
    <HoldButton onHold={() => void undo(transaction.id)} className="h-7 w-full text-[11px]">
      <Undo2 className="size-3" />
      Hold to Undo
    </HoldButton>
  );
}
