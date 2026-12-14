"use client";

import { MessageSquare } from "lucide-react";
import { useState } from "react";
import { MessageAvatar } from "@/components/agents/message";
import { formatSignedMoney } from "@/lib/bank-feed/money";
import { RelativeTime } from "@/components/shared/RelativeTime";
import type { Conversation } from "@/lib/api";
import { parseContact } from "@/lib/bank-feed/contact";
import { cn } from "@/lib/utils";
import { MessageSender, Readiness } from "@/lib/bank-feed/enums";
import { InboxSkeleton } from "./skeletons";

const InboxFilter = { All: "all", Unread: "unread", Waiting: "waiting" } as const;
type InboxFilter = (typeof InboxFilter)[keyof typeof InboxFilter];

const FILTERS: {
  id: InboxFilter;
  label: string;
  empty: string;
  includes: (conversation: Conversation) => boolean;
}[] = [
  {
    id: InboxFilter.All,
    label: "All",
    empty: "Ask a client about a row and the chat will show up here.",
    includes: () => true,
  },
  {
    id: InboxFilter.Unread,
    label: "Unread",
    empty: "You're all caught up.",
    includes: ({ unreadCount }) => unreadCount > 0,
  },
  {
    id: InboxFilter.Waiting,
    label: "Waiting",
    empty: "No clients owe you an answer.",
    includes: ({ readiness }) => readiness === Readiness.WaitingOnClient,
  },
];

interface InboxProps {
  conversations: Conversation[] | undefined;
  failed: boolean;
  typingIds: string[];
  onRetry: () => void;
  onOpen: (conversation: Conversation) => void;
}

export function Inbox({ conversations, failed, typingIds, onRetry, onOpen }: InboxProps) {
  const [filter, setFilter] = useState<InboxFilter>(InboxFilter.All);
  const { empty, includes } = FILTERS.find(({ id }) => id === filter) ?? FILTERS[0];
  const visible = conversations?.filter(includes);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 gap-1.5 border-b border-border px-4 pb-3">
        {FILTERS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
            className={cn(
              "h-7 press rounded-full border px-3 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
              filter === id
                ? "border-foreground bg-foreground text-background"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {visible === undefined ? (
        failed ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center text-xs text-muted-foreground">
            Couldn&rsquo;t load your conversations.
            <button type="button" onClick={onRetry} className="font-medium text-primary">
              Try again
            </button>
          </div>
        ) : (
          <InboxSkeleton />
        )
      ) : visible.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2.5 p-8 text-center">
          <MessageSquare className="size-5 text-muted-foreground" />
          <p className="max-w-52 text-xs leading-relaxed text-muted-foreground">{empty}</p>
        </div>
      ) : (
        <ul className="min-h-0 flex-1 divide-y divide-border/70 overflow-y-auto overscroll-contain">
          {visible.map((conversation) => (
            <li key={conversation.transactionId}>
              <InboxRow
                conversation={conversation}
                typing={typingIds.includes(conversation.transactionId)}
                onOpen={onOpen}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function InboxRow({
  conversation,
  typing,
  onOpen,
}: {
  conversation: Conversation;
  typing: boolean;
  onOpen: (conversation: Conversation) => void;
}) {
  const { clientName, contactName, merchant, amount, messages, unreadCount } = conversation;
  const contact = parseContact(contactName);
  const last = messages.at(-1);
  const unread = unreadCount > 0;

  return (
    <button
      type="button"
      onClick={() => onOpen(conversation)}
      className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors duration-150 outline-none hover:bg-muted/50 focus-visible:bg-muted/50 active:bg-muted"
    >
      <MessageAvatar className="size-9">{contact.initials}</MessageAvatar>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className={cn("truncate text-[13px]", unread ? "font-semibold" : "font-medium")}>
            {clientName}
          </span>
          {last && (
            <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
              <RelativeTime value={last.timestamp} />
            </span>
          )}
        </span>
        <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
          {contact.name} · {merchant} {formatSignedMoney(amount)}
        </span>
        <span className="mt-1 flex items-center justify-between gap-2">
          <span
            className={cn(
              "truncate text-xs",
              typing
                ? "text-primary"
                : unread
                  ? "font-medium text-foreground"
                  : "text-muted-foreground",
            )}
          >
            {typing
              ? "Typing…"
              : `${last?.sender === MessageSender.Accountant ? "You: " : ""}${last?.text}`}
          </span>
          {unread && (
            <span className="inline-flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full bg-sky-600 px-1 text-[10px] font-semibold text-white tabular-nums">
              <span className="sr-only">Unread messages: </span>
              {unreadCount}
            </span>
          )}
        </span>
      </span>
    </button>
  );
}
