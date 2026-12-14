"use client";

import { ArrowRight } from "lucide-react";
import { MessageScroller } from "@/components/agents/message-scroller";
import { Button } from "@/components/motion/button/base";
import type { ClientMessage } from "@/lib/api";
import { parseContact } from "@/lib/bank-feed/contact";
import { ActionType, Readiness } from "@/lib/bank-feed/enums";
import { formatSignedMoney } from "@/lib/bank-feed/money";
import { isPostedOrPosting } from "@/lib/bank-feed/row-rules";
import { Composer } from "./Composer";
import { formatDate, statusLabel, type Topic } from "./conversation";
import { MessageList } from "./MessageList";
import { MessagesSkeleton } from "./skeletons";
import type { Outgoing } from "./use-outbox";

interface ThreadProps {
  topic: Topic;
  /** Its messages are on their way, if it has any. */
  loading: boolean;
  messages: ClientMessage[];
  outgoing: Outgoing | undefined;
  typing: boolean;
  draft: string;
  /** The client whose feed is on screen, so a button that leaves it can say so. */
  activeClientId: string;
  onDraftChange: (text: string) => void;
  onSend: (text: string) => void;
  onEditFailed: () => void;
  onReview: () => void;
}

export function Thread({
  topic,
  loading,
  messages,
  outgoing,
  typing,
  draft,
  activeClientId,
  onDraftChange,
  onSend,
  onEditFailed,
  onReview,
}: ThreadProps) {
  const contact = parseContact(topic.contactName);
  const replied = topic.readiness === Readiness.ClientReplied;

  return (
    <>
      <TopicBar topic={topic} onViewRow={replied ? undefined : onReview} />

      {loading ? (
        <MessagesSkeleton />
      ) : (
        <MessageScroller
          label={`Conversation with ${contact.name}`}
          className="min-h-0 flex-1"
          viewportClassName="px-4 py-4"
          contentClassName="select-text"
        >
          {messages.length === 0 && !outgoing && (
            <p className="mx-auto max-w-56 pt-16 text-center text-xs leading-relaxed text-muted-foreground">
              No messages about this row yet. {contact.greeting}&rsquo;s reply will show up here, so
              you can keep working.
            </p>
          )}
          <MessageList
            contact={contact}
            messages={messages}
            outgoing={outgoing}
            typing={typing}
            onRetry={onSend}
            onEditFailed={onEditFailed}
          />
        </MessageScroller>
      )}

      {replied && !typing && (
        <NextStep
          topic={topic}
          isElsewhere={topic.clientId !== activeClientId}
          onReview={onReview}
        />
      )}

      {isPostedOrPosting(topic) ? (
        <p className="shrink-0 border-t border-border px-4 py-3.5 text-center text-xs text-muted-foreground">
          This row is in QuickBooks, so the chat is closed.
        </p>
      ) : (
        <Composer
          contactName={contact.greeting}
          value={draft}
          blocked={loading || outgoing !== undefined}
          onChange={onDraftChange}
          onSend={onSend}
        />
      )}
    </>
  );
}

/** The row the chat is about. */
function TopicBar({ topic, onViewRow }: { topic: Topic; onViewRow: (() => void) | undefined }) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-card/60 px-4 py-2.5">
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-foreground">
          {topic.merchant} <span className="tabular-nums">{formatSignedMoney(topic.amount)}</span>
        </p>
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
          {formatDate(topic.date)} · {statusLabel(topic.readiness)}
        </p>
      </div>
      {onViewRow && (
        <button
          type="button"
          onClick={onViewRow}
          className="shrink-0 press rounded-md px-1.5 py-1 text-xs font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          View row
        </button>
      )}
    </div>
  );
}

/** Once the client has answered: what the row is now ready for, and the way back to it. */
function NextStep({
  topic,
  isElsewhere,
  onReview,
}: {
  topic: Topic;
  /** The row belongs to a client other than the one on screen. */
  isElsewhere: boolean;
  onReview: () => void;
}) {
  const isExpense = topic.proposedAction === ActionType.Categorize;
  return (
    <div className="flex shrink-0 items-center justify-between gap-3 border-t border-sky-200 bg-sky-50/70 px-4 py-2.5 dark:border-sky-900 dark:bg-sky-950/30">
      <div className="min-w-0">
        <p className="text-[11px] text-muted-foreground">
          {isExpense ? "Proposed category" : "Next step"}
        </p>
        <p className="truncate text-xs font-semibold text-foreground">
          {isExpense ? topic.proposedCategory : "Finish the row"}
        </p>
      </div>
      <Button size="sm" onClick={onReview} className="h-8 shrink-0 rounded-lg px-3 text-xs">
        {isElsewhere ? `Review in ${topic.clientName.split(" ")[0]}` : "Review row"}
        <ArrowRight className="size-3.5" />
      </Button>
    </div>
  );
}
