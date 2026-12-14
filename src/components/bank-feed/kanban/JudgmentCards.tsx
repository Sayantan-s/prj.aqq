"use client";

import { FilePenLine, FileWarning, GitMerge, MessageSquare, Split } from "lucide-react";
import { AnimatedBadge } from "@/components/motion/animated-badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/motion/tooltip";
import { ActionType } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { formatMoney, formatSignedMoney } from "@/lib/bank-feed/money";
import { useBankFeedActions } from "../bank-feed-actions";
import { CardAmount, CardButton, CardTitle, CardTone, KanbanCard } from "./KanbanCard";
import { useKanban } from "./kanban-context";

/** A drafted correction to a locked entry, waiting for approval. */
export function CorrectionDraftCard({ transaction }: { transaction: FeedRow }) {
  const { openTransaction } = useBankFeedActions();
  const { labelAccount } = useKanban();

  return (
    <article className="rounded-xl border border-border bg-background p-3.5 transition-colors duration-150 ease-(--ease-out) hover:border-border-strong">
      <button
        type="button"
        onClick={() => openTransaction(transaction.id)}
        className="flex w-full flex-col gap-2.5 text-left"
      >
        <span className="flex w-full items-center justify-between gap-2">
          <AnimatedBadge status="neutral" size="sm" icon={<FilePenLine className="size-3" />}>
            Approve Correction
          </AnimatedBadge>
          <CardAmount transaction={transaction} />
        </span>
        <span>
          <span className="block text-xs font-semibold text-foreground">
            {transaction.cleanMerchant} · {labelAccount(transaction.accountId)}
          </span>
          <span className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
            Moves ${formatMoney(transaction.amount)} from {transaction.correction?.fromCategory} to{" "}
            {transaction.correction?.toCategory}, dated in an open period.
          </span>
        </span>
        <span className="text-[11px] font-medium text-primary">Review Draft →</span>
      </button>
    </article>
  );
}

const BLOCKERS = {
  [ActionType.Split]: {
    status: "danger",
    Icon: Split,
    label: () => "Blocked: No CSV",
    nextStep: "Upload Payroll Report →",
  },
  [ActionType.Match]: {
    status: "warning",
    Icon: GitMerge,
    label: ({ matchCandidates }: FeedRow) => `Choose Match (${matchCandidates.length})`,
    nextStep: "Pick QBO Match →",
  },
  [ActionType.Categorize]: {
    status: "neutral",
    Icon: FileWarning,
    label: () => "Needs Info",
    nextStep: "Choose a Category →",
  },
} as const;

/** A row only the accountant can settle: a match to pick, a report to add or a charge to explain. */
export function JudgmentCard({ transaction }: { transaction: FeedRow }) {
  const { openTransaction, askClient } = useBankFeedActions();
  const { status, Icon, label, nextStep } = BLOCKERS[transaction.proposedAction];
  const open = () => openTransaction(transaction.id);
  const lacksReport =
    transaction.proposedAction === ActionType.Split && !transaction.reportAttached;

  return (
    <KanbanCard transaction={transaction} tone={lacksReport ? CardTone.Blocked : CardTone.Plain}>
      <div className="flex w-full items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={open} className="text-left">
            <AnimatedBadge status={status} size="sm" icon={<Icon className="size-3" />}>
              {label(transaction)}
            </AnimatedBadge>
          </button>
          <Tooltip>
            <TooltipTrigger>
              <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                {transaction.aiConfidence}% conf
              </span>
            </TooltipTrigger>
            <TooltipContent>
              AI Confidence ({transaction.aiConfidence}%) is separate from Readiness to post.
            </TooltipContent>
          </Tooltip>
        </div>
        <button
          type="button"
          onClick={open}
          className="text-xs font-semibold text-foreground tabular-nums"
        >
          {formatSignedMoney(transaction.amount)}
        </button>
      </div>

      <button type="button" onClick={open} className="flex w-full flex-col gap-2 text-left">
        <div>
          <CardTitle transaction={transaction} />
          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
            {transaction.aiExplanation}
          </p>
        </div>

        <span className="text-[11px] font-medium text-primary">{nextStep}</span>
      </button>
      {transaction.proposedAction === ActionType.Categorize && (
        <CardButton
          variant="secondary"
          onClick={() => askClient(transaction.id)}
          className="self-start"
        >
          <MessageSquare className="size-3" />
          Ask Client
        </CardButton>
      )}
    </KanbanCard>
  );
}
