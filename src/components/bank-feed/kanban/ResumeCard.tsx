"use client";

import { CheckCircle2 } from "lucide-react";
import { AnimatedBadge } from "@/components/motion/animated-badge";
import { ActionType, InFlightStatus, MessageSender } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { formatDollars } from "@/lib/bank-feed/money";
import { isSplitBalanced, lastMessageFrom, selectedMatch } from "@/lib/bank-feed/row-rules";
import { useBankFeedActions } from "../bank-feed-actions";
import { confirmApprove } from "../confirm/confirmations";
import { CardActions, CardAmount, CardButton, CardTitle, CardTone, KanbanCard } from "./KanbanCard";
import { useKanban } from "./kanban-context";

function describeProposal(transaction: FeedRow) {
  switch (transaction.proposedAction) {
    case ActionType.Split:
      return isSplitBalanced(transaction)
        ? `${transaction.splitLines.length} balanced lines (${formatDollars(transaction.amount)}) ready`
        : `Split lines don't add up to ${formatDollars(transaction.amount)} yet`;
    case ActionType.Match:
      return `Matched to ${selectedMatch(transaction)?.qboRef}`;
    case ActionType.Categorize:
      return `Proposed: ${transaction.proposedCategory}`;
  }
}

/** A row that was blocked and can now be approved. */
export function ResumeCard({ transaction }: { transaction: FeedRow }) {
  const { openTransaction, approve } = useBankFeedActions();
  const { askToConfirm, labelAccount } = useKanban();
  const reply = lastMessageFrom(MessageSender.Client, transaction.clientMessages);
  const isUnbalanced =
    transaction.proposedAction === ActionType.Split && !isSplitBalanced(transaction);

  return (
    <KanbanCard transaction={transaction} tone={CardTone.Reply}>
      <button
        type="button"
        onClick={() => openTransaction(transaction.id)}
        className="flex w-full flex-col gap-2 text-left"
      >
        <div className="flex w-full items-center justify-between gap-2">
          <AnimatedBadge status={reply ? "info" : "success"} size="sm">
            {reply ? "Client Replied" : transaction.reportAttached ? "Split Ready" : "Ready"}
          </AnimatedBadge>
          <CardAmount transaction={transaction} />
        </div>

        <div className="w-full">
          <CardTitle transaction={transaction} />
          {reply ? (
            <p className="mt-1 rounded-md bg-sky-50 px-2 py-1 text-[11px] font-medium text-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
              &ldquo;{reply.text}&rdquo;
            </p>
          ) : (
            <p className="mt-1 text-[11px] text-muted-foreground">
              {describeProposal(transaction)}
            </p>
          )}
        </div>
      </button>

      <CardActions>
        <CardButton
          disabled={transaction.readiness === InFlightStatus.Syncing || isUnbalanced}
          aria-haspopup="dialog"
          onClick={() =>
            askToConfirm(
              confirmApprove(transaction, labelAccount(transaction.accountId), () =>
                approve([transaction.id]),
              ),
            )
          }
        >
          <CheckCircle2 className="size-3" />
          Approve &amp; Clear
        </CardButton>
        <CardButton variant="outline" onClick={() => openTransaction(transaction.id)}>
          Open Drawer
        </CardButton>
      </CardActions>
    </KanbanCard>
  );
}
