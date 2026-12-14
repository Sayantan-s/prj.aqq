"use client";

import { Checkbox } from "@/components/motion/checkbox";
import { ActionType, Readiness } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { useBankFeedActions } from "../bank-feed-actions";
import { ReadinessPill } from "./ReadinessPill";

export type TickRows = (ids: string[], checked: boolean) => void;

/** Ticks or clears every ready row in view. */
export function SelectAllCell({ rows, onTick }: { rows: FeedRow[]; onTick: TickRows }) {
  const ready = rows.filter((row) => row.readiness === Readiness.Ready);
  const tickedCount = ready.filter((row) => row.selectedForBulk).length;
  const allTicked = ready.length > 0 && tickedCount === ready.length;

  return (
    <div className="flex items-center justify-center">
      <Checkbox
        checked={allTicked}
        indeterminate={!allTicked && tickedCount > 0}
        disabled={ready.length === 0}
        onCheckedChange={(checked) =>
          onTick(
            ready.map((row) => row.id),
            checked,
          )
        }
        aria-label="Select all ready rows"
      />
    </div>
  );
}

export function SelectCell({ transaction, onTick }: { transaction: FeedRow; onTick: TickRows }) {
  const isReady = transaction.readiness === Readiness.Ready;
  return (
    <div className="flex items-center justify-center" data-row-interactive="true">
      <Checkbox
        checked={isReady && transaction.selectedForBulk}
        disabled={!isReady}
        onCheckedChange={(checked) => onTick([transaction.id], checked)}
        aria-label={`Select ${transaction.cleanMerchant}`}
      />
    </div>
  );
}

function describeProposal({ proposedAction, splitLines, proposedCategory }: FeedRow) {
  if (proposedAction === ActionType.Match) return "Match QBO Payment";
  if (proposedAction === ActionType.Split) return `Split (${splitLines.length} lines)`;
  return proposedCategory;
}

export function ProposalCell({ transaction }: { transaction: FeedRow }) {
  return (
    <div className="flex items-center gap-1.5 text-xs">
      <span className="truncate text-foreground">{describeProposal(transaction)}</span>
      <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground tabular-nums">
        {transaction.aiConfidence}%
      </span>
    </div>
  );
}

export function ReadinessCell({ transaction }: { transaction: FeedRow }) {
  const { openTransaction } = useBankFeedActions();
  return (
    <button
      type="button"
      aria-label={`Open ${transaction.cleanMerchant} readiness details`}
      onClick={() => openTransaction(transaction.id)}
      className="inline-flex justify-end"
    >
      <ReadinessPill transaction={transaction} />
    </button>
  );
}
