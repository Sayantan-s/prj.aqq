"use client";

import { Plus, Upload } from "lucide-react";
import { useState } from "react";
import { AnimatedBadge } from "@/components/motion/animated-badge";
import { Button } from "@/components/motion/button/base";
import type { SavedTask, SplitLine } from "@/lib/api";
import { Category, type SaveTiming } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { needsReport, splitRemainder } from "@/lib/bank-feed/row-rules";
import { useBankFeedActions } from "../../bank-feed-actions";
import { SplitBalanceBar } from "./SplitBalanceBar";
import { SplitLineRow } from "./SplitLineRow";

export function SplitEditor({ transaction }: { transaction: FeedRow }) {
  return (
    <div className="space-y-3">
      {transaction.savedTask && <SavedTaskCard task={transaction.savedTask} />}
      {needsReport(transaction) ? (
        <MissingReport transaction={transaction} />
      ) : (
        <SplitBreakdown transaction={transaction} />
      )}
    </div>
  );
}

function SavedTaskCard({ task }: { task: SavedTask }) {
  return (
    <div className="rounded-xl border border-border bg-card/70 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">
          Saved Task: &ldquo;{task.name}&rdquo;
        </span>
        <AnimatedBadge status="info" size="sm">
          Firm Playbook
        </AnimatedBadge>
      </div>
      <p className="mt-0.5 text-[11px] text-muted-foreground">{task.triggerDescription}</p>
      <ul className="mt-2 space-y-1 text-[11px] text-muted-foreground">
        {task.instructions.map((step, i) => (
          <li key={i}>{step}</li>
        ))}
      </ul>
    </div>
  );
}

function MissingReport({ transaction }: { transaction: FeedRow }) {
  const { attachPayrollReport } = useBankFeedActions();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50/70 p-4 dark:border-rose-900 dark:bg-rose-950/20">
      <div>
        <p className="text-xs font-semibold text-rose-900 dark:text-rose-200">
          Blocked: Missing {transaction.savedTask?.requiredDocument ?? "Payroll Report"}
        </p>
        <p className="mt-0.5 text-[11px] text-rose-800 dark:text-rose-300">
          Aqqrue is {transaction.aiConfidence}% sure this is Payroll, but ratios vary each payday.
          Provide the report to populate split lines.
        </p>
      </div>
      <Button
        size="sm"
        onClick={() => void attachPayrollReport(transaction.id)}
        className="rounded-lg bg-rose-700 text-white hover:bg-rose-800"
      >
        <Upload className="size-3.5" />
        Mock Upload Payroll CSV
      </Button>
    </div>
  );
}

function SplitBreakdown({ transaction }: { transaction: FeedRow }) {
  const { edit, attachPayrollReport } = useBankFeedActions();
  // Only one picker is open at a time: two would paint over each other.
  const [openLineId, setOpenLineId] = useState<string | null>(null);
  const { id, splitLines } = transaction;

  const save = (lines: SplitLine[], timing?: SaveTiming) => edit(id, { splitLines: lines }, timing);
  const updateLine = (lineId: string, patch: Partial<SplitLine>, timing?: SaveTiming) =>
    save(
      splitLines.map((line) => (line.id === lineId ? { ...line, ...patch } : line)),
      timing,
    );
  const addLine = () => {
    const amount = Math.max(0, splitRemainder(transaction));
    const line = { id: crypto.randomUUID(), category: Category.OfficeSupplies, memo: "", amount };
    save([...splitLines, line]);
  };
  const assignRemainderToLast = () => {
    const last = splitLines.at(-1);
    if (!last) return;
    const amount = Math.max(0, Number((last.amount + splitRemainder(transaction)).toFixed(2)));
    updateLine(last.id, { amount });
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-border bg-card/40 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">
          Split Breakdown ({transaction.reportFileName ?? "Manual"})
        </span>
        <div className="flex items-center gap-1.5">
          {transaction.savedTask && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => void attachPayrollReport(id)}
              className="h-7 rounded-lg px-2 text-[11px]"
            >
              Replace CSV
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={addLine}
            className="h-7 rounded-lg px-2 text-[11px]"
          >
            <Plus className="size-3" />
            Add Line
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        {splitLines.map((line) => (
          <SplitLineRow
            key={line.id}
            line={line}
            removable={splitLines.length > 1}
            pickerOpen={openLineId === line.id}
            onPickerOpenChange={(open) => setOpenLineId(open ? line.id : null)}
            onChange={(patch, timing) => updateLine(line.id, patch, timing)}
            onRemove={() => save(splitLines.filter((l) => l.id !== line.id))}
          />
        ))}
      </div>

      <SplitBalanceBar transaction={transaction} onFixLastLine={assignRemainderToLast} />
    </div>
  );
}
