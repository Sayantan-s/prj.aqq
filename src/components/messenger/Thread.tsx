"use client";

import { ArrowRight, ArrowUp, RotateCcw } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
  MessageGroup,
  MessageMarker,
  MessageTyping,
} from "@/components/agents/message";
import { MessageBubble, MessageBubbleContent } from "@/components/agents/message-bubble";
import { MessageScroller } from "@/components/agents/message-scroller";
import { formatSignedMoney } from "@/lib/bank-feed/money";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { Button } from "@/components/motion/button/base";
import type { ClientMessage } from "@/lib/api";
import { isPostedOrPosting } from "@/lib/bank-feed/row-rules";
import { parseContact } from "@/lib/bank-feed/contact";
import { ActionType, MessageSender, Readiness } from "@/lib/bank-feed/enums";
import { formatDate, statusLabel, type Topic } from "./conversation";
import { MessagesSkeleton } from "./skeletons";

/** A message on its way to the server, or one that didn't get there. */
export interface Outgoing {
  text: string;
  failed: boolean;
  /** How many of the accountant's messages were in the chat before it. */
  after: number;
}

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

const dayFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
});

function dayLabel(timestamp: string) {
  const day = new Date(timestamp);
  return day.toDateString() === new Date().toDateString() ? "Today" : dayFormat.format(day);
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
  // Only messages that arrive while the chat is open animate in; its history is just there.
  const [history] = useState(() => new Set(messages.map((m) => m.id)));
  const elsewhere = topic.clientId !== activeClientId;

  return (
    <>
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-card/60 px-4 py-2.5">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-foreground">
            {topic.merchant} <span className="tabular-nums">{formatSignedMoney(topic.amount)}</span>
          </p>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
            {formatDate(topic.date)} · {statusLabel(topic.readiness)}
          </p>
        </div>
        {topic.readiness !== Readiness.ClientReplied && (
          <button
            type="button"
            onClick={onReview}
            className="shrink-0 press rounded-md px-1.5 py-1 text-xs font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            View row
          </button>
        )}
      </div>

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
          <MessageGroup>
            {messages.map((message, index) => {
              const mine = message.sender === MessageSender.Accountant;
              const next = messages[index + 1];
              const endsRun = next?.sender !== message.sender && !(mine && !next && outgoing);
              const day = dayLabel(message.timestamp);
              const startsDay = index === 0 || dayLabel(messages[index - 1].timestamp) !== day;
              return (
                <Fragment key={message.id}>
                  {startsDay && <MessageMarker className="my-2 text-[11px]">{day}</MessageMarker>}
                  <Message
                    from={mine ? "user" : "assistant"}
                    aria-label={mine ? "You" : contact.name}
                    // Yours already popped in while sending.
                    animateIn={!mine && !history.has(message.id)}
                  >
                    {!mine && (
                      <MessageAvatar placeholder={!endsRun} className="text-[10px]">
                        {contact.initials}
                      </MessageAvatar>
                    )}
                    <MessageContent className="gap-0.5">
                      <MessageBubble variant={mine ? "solid" : "soft"}>
                        <MessageBubbleContent className="text-[13px] leading-5 break-words whitespace-pre-wrap">
                          {message.text}
                        </MessageBubbleContent>
                      </MessageBubble>
                      {endsRun && (
                        <MessageFooter>
                          <RelativeTime value={message.timestamp} />
                        </MessageFooter>
                      )}
                    </MessageContent>
                  </Message>
                </Fragment>
              );
            })}

            {outgoing && (
              <Message from="user" aria-label="You" animateIn>
                <MessageContent className="gap-0.5">
                  <MessageBubble variant={outgoing.failed ? "danger" : "solid"}>
                    <MessageBubbleContent className="text-[13px] leading-5 break-words whitespace-pre-wrap">
                      {outgoing.text}
                    </MessageBubbleContent>
                  </MessageBubble>
                  {outgoing.failed ? (
                    <MessageFooter role="alert" className="gap-2.5">
                      <span className="text-destructive">Not sent</span>
                      <button
                        type="button"
                        onClick={() => onSend(outgoing.text)}
                        className="inline-flex press items-center gap-1 font-medium text-foreground"
                      >
                        <RotateCcw className="size-3" />
                        Try again
                      </button>
                      <button
                        type="button"
                        onClick={onEditFailed}
                        className="press font-medium text-foreground"
                      >
                        Edit
                      </button>
                    </MessageFooter>
                  ) : (
                    <MessageFooter>Sending…</MessageFooter>
                  )}
                </MessageContent>
              </Message>
            )}

            {typing && (
              <Message from="assistant" aria-label={`${contact.name} is typing`} animateIn>
                <MessageAvatar className="text-[10px]">{contact.initials}</MessageAvatar>
                <MessageContent>
                  <MessageBubble variant="soft">
                    <MessageBubbleContent>
                      <MessageTyping label={`${contact.name} is typing`} />
                    </MessageBubbleContent>
                  </MessageBubble>
                </MessageContent>
              </Message>
            )}
          </MessageGroup>
        </MessageScroller>
      )}

      {topic.readiness === Readiness.ClientReplied && !typing && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-sky-200 bg-sky-50/70 px-4 py-2.5 dark:border-sky-900 dark:bg-sky-950/30">
          <div className="min-w-0">
            <p className="text-[11px] text-muted-foreground">
              {topic.proposedAction === ActionType.Categorize ? "Proposed category" : "Next step"}
            </p>
            <p className="truncate text-xs font-semibold text-foreground">
              {topic.proposedAction === ActionType.Categorize
                ? topic.proposedCategory
                : "Finish the row"}
            </p>
          </div>
          <Button size="sm" onClick={onReview} className="h-8 shrink-0 rounded-lg px-3 text-xs">
            {elsewhere ? `Review in ${topic.clientName.split(" ")[0]}` : "Review row"}
            <ArrowRight className="size-3.5" />
          </Button>
        </div>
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

function Composer({
  contactName,
  value,
  blocked,
  onChange,
  onSend,
}: {
  contactName: string;
  value: string;
  blocked: boolean;
  onChange: (text: string) => void;
  onSend: (text: string) => void;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const canSend = value.trim() !== "" && !blocked;

  useEffect(() => {
    const input = field.current;
    if (!input) return;
    input.focus({ preventScroll: true });
    input.setSelectionRange(input.value.length, input.value.length);
  }, []);

  const send = () => {
    if (canSend) onSend(value.trim());
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        send();
        field.current?.focus();
      }}
      className="shrink-0 border-t border-border p-3"
    >
      <div className="flex items-end gap-2 rounded-xl border border-border bg-background p-1.5 pl-3 transition-colors duration-150 focus-within:border-primary/60">
        <textarea
          ref={field}
          rows={1}
          maxLength={1000}
          value={value}
          aria-label={`Message ${contactName}`}
          placeholder={`Message ${contactName}`}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            send();
          }}
          className="field-sizing-content max-h-28 min-h-8 flex-1 resize-none bg-transparent py-1.5 text-[13px] leading-5 outline-none placeholder:text-muted-foreground"
        />
        <button
          type="submit"
          aria-label="Send message"
          disabled={!canSend}
          className="flex size-8 shrink-0 press items-center justify-center rounded-lg bg-primary text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:bg-muted disabled:text-muted-foreground"
        >
          <ArrowUp className="size-4" />
        </button>
      </div>
    </form>
  );
}
