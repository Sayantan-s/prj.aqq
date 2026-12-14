"use client";

import { ArrowRight, ChevronDown, Layers, Sparkles } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/motion/button/base";
import { type ButtonState, StatefulButton } from "@/components/motion/button/stateful";
import { NumberTicker } from "@/components/motion/number-ticker";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { formatMoney } from "@/lib/bank-feed/money";
import { buildRoutineClusters } from "@/lib/bank-feed/routine-clusters";
import { isSelectedForBulk } from "@/lib/bank-feed/row-rules";
import { cn } from "@/lib/utils";
import { useBankFeedActions } from "../bank-feed-actions";
import { confirmApproveBatch } from "../confirm/confirmations";
import { useKanban } from "./kanban-context";
import { RoutineRuleChips } from "./RoutineRuleChips";
import { RoutineRuleGrid } from "./RoutineRuleGrid";

/** Routine rows grouped by merchant, kept off the board so it only shows exceptions. */
export function RoutineFastLane({
  clientName,
  rows,
  routineRows,
  batchState,
}: {
  clientName: string;
  rows: FeedRow[];
  routineRows: FeedRow[];
  batchState: ButtonState;
}) {
  const { showTable, approveBatch } = useBankFeedActions();
  const { askToConfirm } = useKanban();
  const [expanded, setExpanded] = useState(false);

  const clusters = buildRoutineClusters(routineRows);
  const total = routineRows.reduce((sum, row) => sum + Math.abs(row.amount), 0);
  const selected = rows.filter(isSelectedForBulk);

  const askToApproveSelected = () => {
    if (selected.length === 0) return;
    const approve = () => approveBatch(selected.map((row) => row.id));
    askToConfirm(confirmApproveBatch(selected, approve));
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card/80 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-primary">
            <Sparkles className="size-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-foreground">
                Routine Fast-Lane ·{" "}
                <NumberTicker value={routineRows.length} duration={0.5} className="tabular-nums" />{" "}
                ready rows (${formatMoney(total)})
              </span>
              <span className="rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                Kept off Kanban
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground max-sm:min-h-[3lh]">
              {clientName} routine charges across {clusters.length}{" "}
              {clusters.length === 1 ? "merchant rule" : "merchant rules"} (94%+ AI confidence).
              Spot-check 1 per rule or approve in bulk.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {clusters.length > 0 && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setExpanded((v) => !v)}
              className="rounded-lg"
            >
              <Layers className="size-3.5 text-primary" />
              {expanded ? "Compact Rules" : `All Rules (${clusters.length})`}
              <ChevronDown
                className={cn(
                  "size-3.5 transition-transform duration-150 ease-(--ease-out)",
                  expanded && "rotate-180",
                )}
              />
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={showTable} className="rounded-lg">
            View Table
          </Button>
          <StatefulButton
            state={batchState}
            size="sm"
            variant="primary"
            disabled={selected.length === 0 && batchState === "idle"}
            loadingText="Syncing to QBO"
            successText="Synced"
            icon={<ArrowRight className="size-3.5" />}
            aria-haspopup="dialog"
            onClick={askToApproveSelected}
            className="w-[168px] rounded-lg"
          >
            Approve {selected.length} &amp; Sync
          </StatefulButton>
        </div>
      </div>

      {clusters.length > 0 &&
        (expanded ? (
          <RoutineRuleGrid clusters={clusters} />
        ) : (
          <RoutineRuleChips clusters={clusters} onShowAll={() => setExpanded(true)} />
        ))}
    </div>
  );
}
