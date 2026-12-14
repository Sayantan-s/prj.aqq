import { useState } from "react";
import { type Topic, toTopic } from "@/components/messenger/conversation";
import type { ClientSummary } from "@/lib/api";
import type { FeedRow } from "@/lib/bank-feed/feed-row";

/** Whether the messenger is open, and on which row's chat. */
export function useChat(rows: FeedRow[], client: ClientSummary | undefined) {
  const [isOpen, setIsOpen] = useState(false);
  const [chatId, setChatId] = useState<string | null>(null);
  // A chat with no messages yet isn't on the server, so keep what it was opened about.
  const [openedTopic, setOpenedTopic] = useState<Topic | null>(null);

  const row = rows.find(({ id }) => id === chatId);
  const keptTopic = openedTopic?.transactionId === chatId ? openedTopic : null;

  return {
    isOpen,
    setIsOpen,
    chatId,
    setChatId,
    topic: row && client ? toTopic(row, client) : keptTopic,
    show: (topic: Topic) => {
      setOpenedTopic(topic);
      setChatId(topic.transactionId);
      setIsOpen(true);
    },
    reset: () => {
      setIsOpen(false);
      setChatId(null);
      setOpenedTopic(null);
    },
  };
}
