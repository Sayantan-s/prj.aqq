"use client";

import { CheckCircle2, ChevronUp, X } from "lucide-react";
import { useState } from "react";
import { NumberTicker } from "@/components/motion/number-ticker";
import {
  MorphPopover,
  MorphPopoverContent,
  MorphPopoverTrigger,
} from "@/components/motion/popover-morph";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { formatSignedMoney } from "@/lib/bank-feed/money";
import { cn } from "@/lib/utils";
import { useBankFeedActions } from "../bank-feed-actions";
import { ClearedDockRow } from "./ClearedDockRow";

/** A floating bar for what has reached QuickBooks. Opens into a list where rows can be undone. */
export function ClearedDock({ rows }: { rows: FeedRow[] }) {
  const { openTransaction } = useBankFeedActions();
  const [open, setOpen] = useState(false);
  const latest = rows[0];

  return (
    <MorphPopover
      open={open}
      onOpenChange={setOpen}
      className="fixed bottom-4 left-4 z-30 sm:left-[50%] sm:translate-x-[-50%]"
    >
      <MorphPopoverTrigger>
        <button
          type="button"
          className="group grid w-[calc(100vw-6rem)] grid-cols-[auto_1fr_auto] items-center gap-3 rounded-2xl border border-border bg-background py-3 pr-3 pl-4 text-left text-xs shadow-[0_10px_28px_-8px_rgb(0_0_0/0.18)] transition-colors duration-150 sm:w-[30rem] md:w-[32.5rem] [@media(hover:hover)_and_(pointer:fine)]:hover:border-border-strong"
        >
          <span className="inline-flex items-center gap-2 font-semibold text-foreground tabular-nums">
            <CheckCircle2 className="size-4 text-primary" />
            <span>
              <NumberTicker value={rows.length} duration={0.45} /> Cleared in QBO
            </span>
          </span>
          <span className="truncate text-[11px] text-muted-foreground">
            {latest && (
              <span className="hidden border-l border-border pl-3 sm:inline">
                Last: {latest.cleanMerchant} {formatSignedMoney(latest.amount)}
              </span>
            )}
          </span>
          {/* Pressing shrinks only this: the panel is placed by measuring the whole bar. */}
          <span className="inline-flex h-7 items-center gap-1 rounded-lg bg-muted px-2.5 text-[11px] font-medium text-foreground transition-transform duration-120 ease-(--ease-out) group-active:scale-[0.97]">
            {/* Both labels take up the space, so the button is one width open or closed. */}
            <span className="grid text-center *:[grid-area:1/1]">
              <span className={cn(open && "invisible")}>Review &amp; Undo</span>
              <span className={cn(!open && "invisible")}>Hide</span>
            </span>
            <ChevronUp
              className={cn(
                "size-3 transition-transform duration-200 ease-(--ease-out)",
                open && "rotate-180",
              )}
            />
          </span>
        </button>
      </MorphPopoverTrigger>

      <MorphPopoverContent
        side="top"
        align="start"
        sideOffset={8}
        radius={16}
        className="w-[calc(100vw-2rem)] overflow-hidden p-0 sm:w-[30rem] md:w-[32.5rem]"
      >
        <DockHeader count={rows.length} onClose={() => setOpen(false)} />
        <div className="max-h-[280px] divide-y divide-border/70 overflow-y-auto overscroll-contain">
          {rows.map((transaction) => (
            <ClearedDockRow
              key={transaction.id}
              transaction={transaction}
              onOpen={() => {
                setOpen(false);
                openTransaction(transaction.id);
              }}
            />
          ))}
        </div>
      </MorphPopoverContent>
    </MorphPopover>
  );
}

function DockHeader({ count, onClose }: { count: number; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border bg-card/70 px-4 py-3">
      <div className="flex items-center gap-2">
        <CheckCircle2 className="size-4 text-primary" />
        <div>
          <h3 className="text-xs font-semibold text-foreground">
            Verified in QuickBooks &ldquo;Categorized&rdquo; ({count})
          </h3>
          <p className="text-[11px] text-muted-foreground">
            Undo checks QuickBooks first, and stops if the entry is locked or was edited.
          </p>
        </div>
      </div>
      <button
        type="button"
        aria-label="Close cleared items tray"
        onClick={onClose}
        className="flex size-7 press items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
