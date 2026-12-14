"use client";

import { NumberTicker } from "@/components/motion/number-ticker";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/motion/tooltip";
import type { Account } from "@/lib/api";
import { isIncomplete, missingRowCount } from "@/lib/bank-feed/account";
import { cn } from "@/lib/utils";

/** QuickBooks' count beside Aqqrue's, so a gap is easy to spot. */
export function AccountCounts({ account }: { account: Account }) {
  const incomplete = isIncomplete(account);
  return (
    <div className="pointer-events-none relative z-10 flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/70 px-2.5 py-1.5 text-xs tabular-nums">
      <div className="pointer-events-auto flex items-center gap-2">
        <Tooltip>
          <TooltipTrigger>
            <span className="inline-flex items-center gap-1 text-muted-foreground">
              QBO{" "}
              <NumberTicker
                value={account.qboForReviewCount}
                duration={0.45}
                className="font-semibold text-foreground"
              />
            </span>
          </TooltipTrigger>
          <TooltipContent>
            Rows currently visible in QuickBooks Online &ldquo;For Review&rdquo;
          </TooltipContent>
        </Tooltip>
        <span className="text-border-strong">/</span>
        <span
          className={cn(
            "inline-flex items-center gap-1 font-medium",
            incomplete
              ? "text-amber-700 dark:text-amber-400"
              : "text-emerald-700 dark:text-emerald-400",
          )}
        >
          Aqqrue{" "}
          <NumberTicker
            value={account.aqqruePulledCount}
            duration={0.55}
            className="font-semibold"
          />
        </span>
      </div>

      {incomplete ? (
        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
          -{missingRowCount(account)} missing
        </span>
      ) : (
        <span className="text-[10px] font-medium text-muted-foreground">100% matched</span>
      )}
    </div>
  );
}
