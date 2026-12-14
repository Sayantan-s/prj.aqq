"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import {
  type IncomingMessage,
  listConversationsOptions,
  markConversationReadMutation,
  unwrap,
  useIncomingMessages,
} from "@/lib/api";
import { draftQuestion, type Topic } from "./conversation";
import { Inbox } from "./Inbox";
import { MessengerPanel } from "./MessengerPanel";
import { MessengerToggle } from "./MessengerToggle";
import { ThreadSkeleton } from "./skeletons";
import { Thread } from "./Thread";
import { useOutbox } from "./use-outbox";

interface MessengerProps {
  activeClientId: string;
  open: boolean;
  /** The transaction whose chat is on screen, or null for the inbox. */
  chatId: string | null;
  /** What that chat is about, for one with no messages yet. */
  fallbackTopic: Topic | null;
  /** The feed `fallbackTopic` comes from is still on its way. */
  feedLoading: boolean;
  onOpenChange: (open: boolean) => void;
  onChatChange: (chatId: string | null) => void;
  /** A reply arrived that isn't already in view. */
  onNotify: (message: IncomingMessage) => void;
  onReview: (clientId: string, transactionId: string) => void;
}

/**
 * One inbox for every client, floating over whichever feed is open. Opening a chat never changes
 * the feed behind it; only reviewing its row does. Stays mounted while closed, so failed and
 * unsent messages are still there when it opens again.
 */
export function Messenger({
  activeClientId,
  open,
  chatId,
  fallbackTopic,
  feedLoading,
  onOpenChange,
  onChatChange,
  onNotify,
  onReview,
}: MessengerProps) {
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);

  const inbox = useQuery({ ...listConversationsOptions(), select: unwrap });
  const outbox = useOutbox(inbox.refetch);
  const { mutate: markRead } = useMutation(markConversationReadMutation());

  const conversation = inbox.data?.find(({ transactionId }) => transactionId === chatId);
  const topic = chatId ? (conversation ?? fallbackTopic) : null;
  const findingTopic = chatId !== null && !topic && (inbox.isPending || feedLoading);
  const messages = conversation?.messages ?? [];

  const typingIds = useIncomingMessages((incoming) => {
    const inView = open && (chatId === null || chatId === incoming.transactionId);
    if (!inView) onNotify(incoming);
  });

  const unreadId = open && conversation?.unreadCount ? conversation.transactionId : null;
  useEffect(() => {
    if (unreadId) markRead({ path: { transactionId: unreadId } });
  }, [unreadId, markRead]);

  const close = () => {
    // Don't strand keyboard focus in a panel that is going away.
    if (panel.current?.contains(document.activeElement)) toggle.current?.focus();
    onOpenChange(false);
  };

  return (
    // Below drawers (z-50): there, the drawer's own actions matter more.
    <div className="fixed right-4 bottom-4 z-40 sm:right-6">
      <MessengerPanel
        ref={panel}
        open={open}
        topic={topic}
        findingTopic={findingTopic}
        onBack={() => onChatChange(null)}
        onClose={close}
      >
        {findingTopic ? (
          <ThreadSkeleton />
        ) : topic ? (
          <Thread
            // Remount per chat: history, scroll position and focus all start over. Wait for
            // the conversations first, so history isn't mistaken for new messages.
            key={`${topic.transactionId}:${inbox.isSuccess}`}
            topic={topic}
            loading={inbox.isPending}
            messages={messages}
            outgoing={outbox.outgoingIn(topic.transactionId, messages)}
            typing={typingIds.includes(topic.transactionId)}
            draft={
              outbox.drafts[topic.transactionId] ??
              (inbox.isPending || messages.length > 0 ? "" : draftQuestion(topic))
            }
            activeClientId={activeClientId}
            onDraftChange={(text) => outbox.setDraft(topic.transactionId, text)}
            onSend={(text) => void outbox.send(topic.transactionId, text, messages)}
            onEditFailed={() => outbox.editFailed(topic.transactionId)}
            onReview={() => onReview(topic.clientId, topic.transactionId)}
          />
        ) : (
          <Inbox
            conversations={inbox.data}
            failed={inbox.isError}
            typingIds={typingIds}
            onRetry={() => void inbox.refetch()}
            onOpen={(chat) => onChatChange(chat.transactionId)}
          />
        )}
      </MessengerPanel>

      <MessengerToggle
        ref={toggle}
        open={open}
        unreadCount={inbox.data?.reduce((sum, { unreadCount }) => sum + unreadCount, 0) ?? 0}
        onClick={() => (open ? close() : onOpenChange(true))}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) close();
        }}
      />
    </div>
  );
}
