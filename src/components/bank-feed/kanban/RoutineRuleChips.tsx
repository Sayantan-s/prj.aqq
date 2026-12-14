"use client";

import { formatMoney } from "@/lib/bank-feed/money";
import type { RoutineCluster } from "@/lib/bank-feed/routine-clusters";
import { useBankFeedActions } from "../bank-feed-actions";

const VISIBLE_CHIPS = 6;

/** The largest merchant rules on one line. Each opens one of its rows to spot-check. */
export function RoutineRuleChips({
  clusters,
  onShowAll,
}: {
  clusters: RoutineCluster[];
  onShowAll: () => void;
}) {
  const { openTransaction } = useBankFeedActions();
  const hiddenCount = Math.max(0, clusters.length - VISIBLE_CHIPS);

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-2.5">
      {clusters.slice(0, VISIBLE_CHIPS).map((cluster) => (
        <button
          key={cluster.key}
          type="button"
          onClick={() => openTransaction(cluster.rows[0].id)}
          className="inline-flex press items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 text-left text-[11px] transition-[transform,border-color,background-color] duration-150 ease-(--ease-out) hover:border-border-strong hover:bg-card"
        >
          <span className="font-semibold text-foreground">{cluster.merchant}</span>
          <span className="rounded bg-muted px-1 py-0.5 text-[10px] font-semibold text-foreground tabular-nums">
            ×{cluster.rows.length}
          </span>
          <span className="text-muted-foreground tabular-nums">
            · ${formatMoney(cluster.totalAmount)}
          </span>
          {cluster.outlierIds.size > 0 && (
            <span
              title={`${cluster.outlierIds.size} amount outlier(s)`}
              className="size-1.5 rounded-full bg-amber-500"
            />
          )}
        </button>
      ))}
      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={onShowAll}
          className="inline-flex press items-center rounded-lg border border-dashed border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground"
        >
          +{hiddenCount} more rules
        </button>
      )}
    </div>
  );
}
