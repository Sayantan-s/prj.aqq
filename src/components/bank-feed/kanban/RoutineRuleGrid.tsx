"use client";

import { Button } from "@/components/motion/button/base";
import { formatDollars, formatMoney } from "@/lib/bank-feed/money";
import type { RoutineCluster } from "@/lib/bank-feed/routine-clusters";
import { useBankFeedActions } from "../bank-feed-actions";
import { confirmApproveBatch } from "../confirm/confirmations";
import { useKanban } from "./kanban-context";

/** Every merchant rule as a card that can be spot-checked or approved as a whole. */
export function RoutineRuleGrid({ clusters }: { clusters: RoutineCluster[] }) {
  return (
    <div className="grid grid-cols-1 gap-2 border-t border-border/70 pt-3 sm:grid-cols-2 lg:grid-cols-3">
      {clusters.map((cluster) => (
        <RoutineRuleCard key={cluster.key} cluster={cluster} />
      ))}
    </div>
  );
}

function RoutineRuleCard({ cluster }: { cluster: RoutineCluster }) {
  const { openTransaction, approveBatch } = useBankFeedActions();
  const { askToConfirm } = useKanban();
  const { rows, minAmount, maxAmount } = cluster;

  return (
    <div className="flex flex-col justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-xs font-semibold text-foreground">
              {cluster.merchant}
            </span>
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-foreground tabular-nums">
              ×{rows.length}
            </span>
            {cluster.outlierIds.size > 0 && (
              <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                {cluster.outlierIds.size} outlier
              </span>
            )}
            {cluster.editedCount > 0 && (
              <span className="rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                {cluster.editedCount} edited
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
            {cluster.category} ·{" "}
            {minAmount === maxAmount
              ? formatDollars(minAmount)
              : `${formatDollars(minAmount)}–${formatDollars(maxAmount)}`}{" "}
            each ·{" "}
            <span className="font-medium text-foreground tabular-nums">
              ${formatMoney(cluster.totalAmount)}
            </span>{" "}
            total
          </p>
        </div>
        <span className="shrink-0 text-[10px] font-medium text-muted-foreground tabular-nums">
          {cluster.lowestConfidence}%+
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 pt-0.5">
        <Button
          variant="outline"
          size="sm"
          onClick={() => openTransaction(rows[0].id)}
          className="h-7 rounded-md px-2.5 text-[11px]"
        >
          Spot-check 1 of {rows.length} →
        </Button>
        <Button
          variant="secondary"
          size="sm"
          aria-haspopup="dialog"
          onClick={() =>
            askToConfirm(confirmApproveBatch(rows, () => approveBatch(rows.map((row) => row.id))))
          }
          className="h-7 rounded-md px-2.5 text-[11px] font-semibold"
        >
          Approve {rows.length}
        </Button>
      </div>
    </div>
  );
}
