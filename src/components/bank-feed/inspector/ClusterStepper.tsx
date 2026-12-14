"use client";

import { ChevronLeft, ChevronRight, Layers, type LucideIcon } from "lucide-react";
import { formatMoney } from "@/lib/bank-feed/money";
import type { ClusterPosition } from "@/lib/bank-feed/routine-clusters";
import { useBankFeedActions } from "../bank-feed-actions";

/** Steps through a merchant's routine charges without closing the drawer. */
export function ClusterStepper({
  transactionId,
  position: { cluster, index },
}: {
  transactionId: string;
  position: ClusterPosition;
}) {
  const { rows } = cluster;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card/70 px-3.5 py-2.5">
      <div className="flex min-w-0 items-center gap-2">
        <Layers className="size-3.5 shrink-0 text-primary" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-xs font-semibold text-foreground">
              {cluster.merchant} · {rows.length} routine
            </span>
            {cluster.outlierIds.has(transactionId) && (
              <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                Amount outlier
              </span>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground tabular-nums">
            ${formatMoney(cluster.totalAmount)} total across cluster
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="px-1 text-[11px] font-medium text-muted-foreground tabular-nums">
          {index + 1} of {rows.length}
        </span>
        <StepButton
          label="Previous charge in cluster"
          Icon={ChevronLeft}
          targetId={rows[index - 1]?.id}
        />
        <StepButton
          label="Next charge in cluster"
          Icon={ChevronRight}
          targetId={rows[index + 1]?.id}
        />
      </div>
    </div>
  );
}

/** Disabled at either end of the cluster, where there is no row to go to. */
function StepButton({
  label,
  Icon,
  targetId,
}: {
  label: string;
  Icon: LucideIcon;
  targetId: string | undefined;
}) {
  const { openTransaction } = useBankFeedActions();
  return (
    <button
      type="button"
      aria-label={label}
      disabled={targetId === undefined}
      onClick={() => targetId && openTransaction(targetId)}
      className="flex size-7 press items-center justify-center rounded-md border border-border bg-background text-foreground transition-colors hover:bg-card disabled:opacity-35"
    >
      <Icon className="size-3.5" />
    </button>
  );
}
