"use client";

import { Undo2 } from "lucide-react";
import { AnimatedBadge } from "@/components/motion/animated-badge";
import { HoldButton } from "@/components/shared/HoldButton";
import { InFlightStatus } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";

export function HoldToUndo({
  transaction,
  label,
  onHold,
}: {
  transaction: FeedRow;
  label: string;
  onHold: () => void;
}) {
  return (
    // One width for every label, so the text beside it never moves.
    <div className="flex h-9 w-[176px] items-center justify-center">
      {transaction.readiness === InFlightStatus.Undoing ? (
        <AnimatedBadge status="loading" size="md">
          Checking QBO...
        </AnimatedBadge>
      ) : (
        <HoldButton onHold={onHold} className="h-9 w-full text-xs">
          <Undo2 className="size-3.5" />
          {label}
        </HoldButton>
      )}
    </div>
  );
}

/** The same control with what it does spelled out beside it. */
export function UndoRow({
  children,
  ...hold
}: React.ComponentProps<typeof HoldToUndo> & { children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background p-3">
      <p className="min-w-[180px] flex-1 text-[11px] leading-snug text-muted-foreground">
        {children}
      </p>
      <HoldToUndo {...hold} />
    </div>
  );
}
