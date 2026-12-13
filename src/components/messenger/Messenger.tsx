"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { ChevronLeft, MessageSquare, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import {
  askClientMutation,
  type IncomingMessage,
  listConversationsOptions,
  markConversationReadMutation,
  unwrap,
  useIncomingMessages,
} from "@/lib/api";
import { SkeletonText } from "@/components/bank-feed/Skeleton";
import { EASE_OUT } from "@/lib/ease";
import { omitKey } from "@/lib/omit-key";
import { cn } from "@/lib/utils";
import { draftQuestion, parseContact, type Topic } from "./conversation";
import { Inbox } from "./Inbox";
import { dropSentDraft, saveDraft, useSavedDrafts } from "./saved-drafts";
import { ThreadSkeleton } from "./skeletons";
import { type Outgoing, Thread } from "./Thread";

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

const countMine = (messages: { sender: string }[]) =>
  messages.filter((m) => m.sender === "accountant").length;

/**
 * One inbox for every client, floating over whichever feed is open. Opening a chat never changes
 * the feed behind it; only reviewing its row does. Stays mounted while closed, so failed messages are
 * still there on return. Unsent text is also saved in this browser, so it survives leaving the app.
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
  const reduce = useReducedMotion() ?? false;
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const savedDrafts = useSavedDrafts();
  // What was typed since the app opened. It wins over what was saved before.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [outbox, setOutbox] = useState<Record<string, Outgoing>>({});

  const inbox = useQuery({ ...listConversationsOptions(), select: unwrap });
  const ask = useMutation(askClientMutation());
  const { mutate: markRead } = useMutation(markConversationReadMutation());

  const conversation = inbox.data?.find((c) => c.transactionId === chatId);
  const topic = chatId ? (conversation ?? fallbackTopic) : null;
  const findingTopic = chatId !== null && !topic && (inbox.isPending || feedLoading);
  const messages = conversation?.messages ?? [];
  const unreadTotal = inbox.data?.reduce((sum, c) => sum + c.unreadCount, 0) ?? 0;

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

  const showDraft = (id: string, text: string) => setDrafts((prev) => ({ ...prev, [id]: text }));
  const setDraft = (id: string, text: string) => {
    showDraft(id, text);
    saveDraft(id, text);
  };
  const clearOutgoing = (id: string) => setOutbox((prev) => omitKey(prev, id));

  const send = async (id: string, text: string) => {
    setOutbox((prev) => ({ ...prev, [id]: { text, failed: false, after: countMine(messages) } }));
    showDraft(id, "");
    // Stays saved until it is sent, in case that fails or the tab closes first.
    saveDraft(id, text);
    try {
      await ask.mutateAsync({ path: { transactionId: id }, body: { text } });
      dropSentDraft(id, text);
      await inbox.refetch();
      clearOutgoing(id);
    } catch {
      // The chat shows it as not sent, with a way to retry.
      setOutbox((prev) => ({ ...prev, [id]: { ...prev[id], failed: true } }));
    }
  };

  const pending = topic ? outbox[topic.transactionId] : undefined;
  // The refreshed chat can already include it.
  const outgoing = pending && countMine(messages) <= pending.after ? pending : undefined;
  const contact = topic && parseContact(topic.contactName);

  return (
    // Below drawers (z-50): there, the drawer's own actions matter more.
    <div className="fixed right-4 bottom-4 z-40 sm:right-6">
      {/* Already open on return, so it doesn't pop in again. */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.section
            ref={panel}
            aria-label={contact ? `Chat with ${contact.name}` : "Messages"}
            initial={{ opacity: 0, transform: reduce ? "none" : "translateY(8px) scale(0.96)" }}
            animate={{ opacity: 1, transform: reduce ? "none" : "translateY(0px) scale(1)" }}
            exit={{
              opacity: 0,
              transform: reduce ? "none" : "translateY(4px) scale(0.98)",
              transition: { duration: 0.14, ease: EASE_OUT },
            }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
            // Grows out of the button that opened it.
            style={{ transformOrigin: "calc(100% - 24px) calc(100% + 36px)" }}
            onKeyDown={(event) => {
              if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
              event.stopPropagation();
              close();
            }}
            className="absolute right-0 bottom-full mb-3 flex h-[min(580px,calc(100dvh-6.5rem))] w-[min(384px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-[0_24px_60px_-16px_rgb(0_0_0/0.28)]"
          >
            <header className="flex shrink-0 items-center gap-2 px-4 py-3">
              {(topic || findingTopic) && (
                <button
                  type="button"
                  aria-label="Back to all messages"
                  onClick={() => onChatChange(null)}
                  className="-ml-2 flex size-8 shrink-0 press items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ChevronLeft className="size-4.5" />
                </button>
              )}
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm font-semibold tracking-tight text-foreground">
                  {contact?.name ?? (findingTopic ? <SkeletonText className="w-24" /> : "Messages")}
                </h2>
                <p className="truncate text-[11px] text-muted-foreground">
                  {findingTopic && <SkeletonText className="w-32" />}
                  {topic
                    ? [topic.clientName, contact?.role].filter(Boolean).join(" · ")
                    : !findingTopic && "All clients"}
                </p>
              </div>
            </header>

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
                outgoing={outgoing}
                typing={typingIds.includes(topic.transactionId)}
                draft={
                  drafts[topic.transactionId] ??
                  savedDrafts[topic.transactionId] ??
                  (inbox.isPending || messages.length > 0 ? "" : draftQuestion(topic))
                }
                activeClientId={activeClientId}
                onDraftChange={(text) => setDraft(topic.transactionId, text)}
                onSend={(text) => void send(topic.transactionId, text)}
                onEditFailed={() => {
                  if (pending) setDraft(topic.transactionId, pending.text);
                  clearOutgoing(topic.transactionId);
                }}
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
          </motion.section>
        )}
      </AnimatePresence>

      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-label={
          open
            ? "Close messages"
            : unreadTotal > 0
              ? `Open messages, ${unreadTotal} unread`
              : "Open messages"
        }
        onClick={() => (open ? close() : onOpenChange(true))}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) close();
        }}
        className="relative flex size-12 press items-center justify-center rounded-full bg-foreground text-background shadow-[0_10px_28px_-8px_rgb(0_0_0/0.35)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        {[
          { Icon: MessageSquare, shown: !open },
          { Icon: X, shown: open },
        ].map(({ Icon, shown }, index) => (
          <Icon
            key={index}
            aria-hidden
            className={cn(
              "absolute size-5 transition-[opacity,transform,filter] duration-200 ease-(--ease-out) motion-reduce:transition-opacity",
              !shown && "scale-75 opacity-0 blur-[2px] motion-reduce:scale-100",
            )}
          />
        ))}
        <span
          aria-hidden
          className={cn(
            "absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-sky-600 px-1 text-[11px] font-semibold text-white tabular-nums ring-2 ring-background transition-[opacity,transform] duration-200 ease-(--ease-out)",
            unreadTotal === 0 && "scale-90 opacity-0",
          )}
        >
          {unreadTotal || ""}
        </span>
      </button>
    </div>
  );
}
