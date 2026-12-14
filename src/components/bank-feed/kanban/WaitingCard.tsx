"use client";

import { Clock, MessageSquare } from "lucide-react";
import { AnimatedBadge } from "@/components/motion/animated-badge";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { MessageSender } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { lastMessageFrom } from "@/lib/bank-feed/row-rules";
import { useBankFeedActions } from "../bank-feed-actions";
import { CardActions, CardAmount, CardButton, CardTitle, KanbanCard } from "./KanbanCard";

/** A row parked until the client answers. */
export function WaitingCard({ transaction }: { transaction: FeedRow }) {
  const { openTransaction, askClient } = useBankFeedActions();
  const question = lastMessageFrom(MessageSender.Accountant, transaction.clientMessages);

  return (
    <KanbanCard transaction={transaction}>
      <button
        type="button"
        onClick={() => openTransaction(transaction.id)}
        className="flex w-full flex-col gap-2 text-left"
      >
        <div className="flex w-full items-center justify-between gap-2">
          <AnimatedBadge status="neutral" size="sm" icon={<Clock className="size-3" />}>
            {transaction.askedAt ? (
              <>
                Asked <RelativeTime value={transaction.askedAt} />
              </>
            ) : (
              "Waiting"
            )}
          </AnimatedBadge>
          <CardAmount transaction={transaction} />
        </div>
        <div>
          <CardTitle transaction={transaction} />
          {question && (
            <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground italic">
              &ldquo;{question.text}&rdquo;
            </p>
          )}
        </div>
      </button>

      <CardActions>
        <CardButton variant="secondary" onClick={() => askClient(transaction.id)}>
          <MessageSquare className="size-3" />
          Open Chat
        </CardButton>
        <CardButton
          variant="ghost"
          onClick={() => openTransaction(transaction.id)}
          className="px-2"
        >
          Details
        </CardButton>
      </CardActions>
    </KanbanCard>
  );
}
