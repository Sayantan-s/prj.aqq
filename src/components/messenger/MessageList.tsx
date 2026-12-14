"use client";

import { RotateCcw } from "lucide-react";
import { Fragment, useState } from "react";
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
import { RelativeTime } from "@/components/shared/RelativeTime";
import type { ClientMessage } from "@/lib/api";
import type { parseContact } from "@/lib/bank-feed/contact";
import { MessageSender } from "@/lib/bank-feed/enums";
import type { Outgoing } from "./use-outbox";

type Contact = ReturnType<typeof parseContact>;

const TEXT_CLASSES = "text-[13px] leading-5 break-words whitespace-pre-wrap";

const dayFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
});

function dayLabel(timestamp: string) {
  const day = new Date(timestamp);
  return day.toDateString() === new Date().toDateString() ? "Today" : dayFormat.format(day);
}

interface MessageListProps {
  contact: Contact;
  messages: ClientMessage[];
  outgoing: Outgoing | undefined;
  typing: boolean;
  onRetry: (text: string) => void;
  onEditFailed: () => void;
}

export function MessageList({
  contact,
  messages,
  outgoing,
  typing,
  onRetry,
  onEditFailed,
}: MessageListProps) {
  // Only messages that arrive while the chat is open animate in; its history is just there.
  const [history] = useState(() => new Set(messages.map((message) => message.id)));

  return (
    <MessageGroup>
      {messages.map((message, index) => {
        const previous = messages[index - 1];
        const next = messages[index + 1];
        const mine = message.sender === MessageSender.Accountant;
        const day = dayLabel(message.timestamp);
        const startsDay = !previous || dayLabel(previous.timestamp) !== day;
        return (
          <Fragment key={message.id}>
            {startsDay && <MessageMarker className="my-2 text-[11px]">{day}</MessageMarker>}
            <SentMessage
              message={message}
              contact={contact}
              endsRun={next?.sender !== message.sender && !(mine && !next && outgoing)}
              // Yours already popped in while sending.
              animateIn={!mine && !history.has(message.id)}
            />
          </Fragment>
        );
      })}

      {outgoing && <OutgoingMessage outgoing={outgoing} onRetry={onRetry} onEdit={onEditFailed} />}
      {typing && <TypingIndicator contact={contact} />}
    </MessageGroup>
  );
}

function SentMessage({
  message,
  contact,
  endsRun,
  animateIn,
}: {
  message: ClientMessage;
  contact: Contact;
  /** The last of several in a row from one person, which carries their avatar and the time. */
  endsRun: boolean;
  animateIn: boolean;
}) {
  const mine = message.sender === MessageSender.Accountant;
  return (
    <Message
      from={mine ? "user" : "assistant"}
      aria-label={mine ? "You" : contact.name}
      animateIn={animateIn}
    >
      {!mine && (
        <MessageAvatar placeholder={!endsRun} className="text-[10px]">
          {contact.initials}
        </MessageAvatar>
      )}
      <MessageContent className="gap-0.5">
        <MessageBubble variant={mine ? "solid" : "soft"}>
          <MessageBubbleContent className={TEXT_CLASSES}>{message.text}</MessageBubbleContent>
        </MessageBubble>
        {endsRun && (
          <MessageFooter>
            <RelativeTime value={message.timestamp} />
          </MessageFooter>
        )}
      </MessageContent>
    </Message>
  );
}

function OutgoingMessage({
  outgoing: { text, failed },
  onRetry,
  onEdit,
}: {
  outgoing: Outgoing;
  onRetry: (text: string) => void;
  onEdit: () => void;
}) {
  return (
    <Message from="user" aria-label="You" animateIn>
      <MessageContent className="gap-0.5">
        <MessageBubble variant={failed ? "danger" : "solid"}>
          <MessageBubbleContent className={TEXT_CLASSES}>{text}</MessageBubbleContent>
        </MessageBubble>
        {failed ? (
          <MessageFooter role="alert" className="gap-2.5">
            <span className="text-destructive">Not sent</span>
            <button
              type="button"
              onClick={() => onRetry(text)}
              className="inline-flex press items-center gap-1 font-medium text-foreground"
            >
              <RotateCcw className="size-3" />
              Try again
            </button>
            <button type="button" onClick={onEdit} className="press font-medium text-foreground">
              Edit
            </button>
          </MessageFooter>
        ) : (
          <MessageFooter>Sending…</MessageFooter>
        )}
      </MessageContent>
    </Message>
  );
}

function TypingIndicator({ contact }: { contact: Contact }) {
  const label = `${contact.name} is typing`;
  return (
    <Message from="assistant" aria-label={label} animateIn>
      <MessageAvatar className="text-[10px]">{contact.initials}</MessageAvatar>
      <MessageContent>
        <MessageBubble variant="soft">
          <MessageBubbleContent>
            <MessageTyping label={label} />
          </MessageBubbleContent>
        </MessageBubble>
      </MessageContent>
    </Message>
  );
}
