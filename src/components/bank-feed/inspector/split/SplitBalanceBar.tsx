"use client";

import { NumberTicker } from "@/components/motion/number-ticker";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { formatMoney } from "@/lib/bank-feed/money";
import { isSplitBalanced, splitRemainder, splitTotal } from "@/lib/bank-feed/row-rules";
import { cn } from "@/lib/utils";

/** Keeps the running total in view: the lines have to add up to the bank amount. */
export function SplitBalanceBar({
  transaction,
  onFixLastLine,
}: {
  transaction: FeedRow;
  onFixLastLine: () => void;
}) {
  const balanced = isSplitBalanced(transaction);
  const remainder = splitRemainder(transaction);

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-semibold",
        balanced
          ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
          : "bg-rose-500/15 text-rose-800 dark:text-rose-300",
      )}
    >
      <span className="tabular-nums">
        Total:{" "}
        <NumberTicker value={splitTotal(transaction)} decimals={2} prefix="$" duration={0.35} /> / $
        {formatMoney(transaction.amount)}
      </span>
      {balanced ? (
        <span>✓ Balanced ($0.00 diff)</span>
      ) : (
        <div className="flex items-center gap-2">
          <span>
            {remainder > 0 ? "Remaining" : "Over"}: ${formatMoney(remainder)}
          </span>
          <button
            type="button"
            onClick={onFixLastLine}
            className="rounded bg-rose-700 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-rose-800"
          >
            Fix Last Line
          </button>
        </div>
      )}
    </div>
  );
}
