import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { askClientMutation, type ClientMessage } from "@/lib/api";
import { MessageSender } from "@/lib/bank-feed/enums";
import { omitKey } from "@/lib/omit-key";

/** A message on its way to the server, or one that didn't get there. */
export interface Outgoing {
  text: string;
  failed: boolean;
  /** How many of the accountant's messages were in the chat before it. */
  after: number;
}

const countMine = (messages: ClientMessage[]) =>
  messages.filter(({ sender }) => sender === MessageSender.Accountant).length;

/** What has been written but isn't in a chat yet: drafts, and messages being sent. */
export function useOutbox(refreshChats: () => Promise<unknown>) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [outbox, setOutbox] = useState<Record<string, Outgoing>>({});
  const ask = useMutation(askClientMutation());

  const setDraft = (id: string, text: string) => setDrafts((prev) => ({ ...prev, [id]: text }));
  const clearOutgoing = (id: string) => setOutbox((prev) => omitKey(prev, id));

  return {
    drafts,
    setDraft,
    outgoingIn: (id: string, messages: ClientMessage[]) => {
      const pending: Outgoing | undefined = outbox[id];
      // The refreshed chat can already include it.
      return pending && countMine(messages) <= pending.after ? pending : undefined;
    },
    send: async (id: string, text: string, messages: ClientMessage[]) => {
      setOutbox((prev) => ({ ...prev, [id]: { text, failed: false, after: countMine(messages) } }));
      setDraft(id, "");
      try {
        await ask.mutateAsync({ path: { transactionId: id }, body: { text } });
        await refreshChats();
        clearOutgoing(id);
      } catch {
        // The chat shows it as not sent, with a way to retry.
        setOutbox((prev) => ({ ...prev, [id]: { ...prev[id], failed: true } }));
      }
    },
    /** Puts a message that wasn't sent back in the composer. */
    editFailed: (id: string) => {
      const pending: Outgoing | undefined = outbox[id];
      if (pending) setDraft(id, pending.text);
      clearOutgoing(id);
    },
  };
}
