"use client";

import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/motion/button/base";
import { type ButtonState, StatefulButton } from "@/components/motion/button/stateful";
import { ActionType, InFlightStatus } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { formatDollars, formatMoney } from "@/lib/bank-feed/money";
import type { RoutineCluster } from "@/lib/bank-feed/routine-clusters";
import { canApprove, selectedMatch, splitTotal } from "@/lib/bank-feed/row-rules";
import { useBankFeedActions } from "../bank-feed-actions";

function describeEffect(transaction: FeedRow) {
  switch (transaction.proposedAction) {
    case ActionType.Match: {
      const entry = selectedMatch(transaction)?.qboRef ?? "selected QBO entry";
      return `Links this bank row to ${entry} (no duplicate created) & moves row to Categorized.`;
    }
    case ActionType.Split: {
      const total = formatDollars(splitTotal(transaction));
      return `Posts 1 balanced split (${transaction.splitLines.length} lines · ${total}) to QBO & clears bank row.`;
    }
    case ActionType.Categorize:
      return `Creates 1 Expense under "${transaction.proposedCategory}" (${formatDollars(transaction.amount)}) & moves row from For Review → Categorized.`;
  }
}

/** Says what approving will do in QuickBooks, next to the buttons that do it. */
export function ApprovalFooter({
  transaction,
  cluster,
}: {
  transaction: FeedRow;
  cluster?: RoutineCluster;
}) {
  const { approve } = useBankFeedActions();
  const state: ButtonState = transaction.readiness === InFlightStatus.Syncing ? "loading" : "idle";
  const isIdle = state === "idle";

  return (
    <div className="border-t border-border bg-card/80 px-6 py-4">
      <div className="flex items-start gap-2 text-xs">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-foreground">
            Before You Approve — What Will Happen in QuickBooks:
          </p>
          <p className="mt-0.5 min-h-[2lh] text-[11px] leading-relaxed text-muted-foreground">
            {describeEffect(transaction)}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        {cluster && transaction.proposedAction === ActionType.Categorize && (
          <Button
            variant="secondary"
            size="sm"
            disabled={!isIdle}
            onClick={() => void approve(cluster.rows.map((row) => row.id))}
            className="w-full rounded-lg sm:w-auto"
          >
            Approve All {cluster.rows.length} (${formatMoney(cluster.totalAmount)})
          </Button>
        )}
        <StatefulButton
          state={state}
          disabled={isIdle && !canApprove(transaction)}
          loadingText="Posting to QBO"
          successText="Cleared in QBO"
          onClick={() => void approve([transaction.id])}
          className="w-full rounded-lg sm:w-auto"
        >
          Approve &amp; Sync to QuickBooks
        </StatefulButton>
      </div>
    </div>
  );
}
