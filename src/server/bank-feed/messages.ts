import type { Conversation } from "@/lib/bank-feed/contracts";
import { LogActor, MessageSender, Readiness } from "@/lib/bank-feed/enums";
import { addLog } from "./activity-log";
import { invalidState, requireClient, requireEditable, requireTransaction } from "./guards";
import { deliverReply, readState } from "./read-state";
import { replyDelay, TYPING_MS } from "./demo-script";
import type { StoredTransaction } from "./state";
import { store } from "./store";

/**
 * Returns replies that arrived after the cursor. Without one, or with one from before a reset,
 * returns only a fresh cursor, so old messages never show up as new.
 */
export async function listIncomingMessages(after?: string) {
  const { seedId, inbox, transactions } = await readState();
  const [cursorSeed, position] = after?.split(":") ?? [];
  const seen =
    cursorSeed === seedId && /^\d+$/.test(position ?? "") ? Number(position) : inbox.length;
  const typingBy = new Date(Date.now() + TYPING_MS).toISOString();
  return {
    cursor: `${seedId}:${inbox.length}`,
    messages: inbox.slice(seen),
    typingTransactionIds: transactions.flatMap((transaction) =>
      transaction.pendingReply && transaction.pendingReply.dueAt <= typingBy
        ? [transaction.id]
        : [],
    ),
  };
}

function toConversation(transaction: StoredTransaction): Conversation {
  const client = requireClient(transaction.clientId);
  return {
    transactionId: transaction.id,
    clientId: client.id,
    clientName: client.name,
    contactName: client.contactName,
    merchant: transaction.cleanMerchant,
    amount: transaction.amount,
    date: transaction.date,
    readiness: transaction.readiness,
    proposedAction: transaction.proposedAction,
    proposedCategory: transaction.proposedCategory,
    messages: transaction.clientMessages,
    unreadCount: transaction.unreadReplies,
  };
}

export async function listConversations() {
  const latest = (c: Conversation) => c.messages.at(-1)?.timestamp ?? "";
  return (await readState()).transactions
    .filter((transaction) => transaction.clientMessages.length > 0)
    .map(toConversation)
    .toSorted((a, b) => latest(b).localeCompare(latest(a)));
}

export function markConversationRead(id: string) {
  return store.update((state) => {
    const transaction = requireTransaction(state, id);
    transaction.unreadReplies = 0;
    return toConversation(transaction);
  });
}

export function askClient(id: string, text: string) {
  return store.update((state) => {
    const transaction = requireTransaction(state, id);
    requireEditable(transaction);
    const now = new Date();
    const timestamp = now.toISOString();
    transaction.clientMessages.push({
      id: crypto.randomUUID(),
      sender: MessageSender.Accountant,
      senderName: "You (Accountant)",
      timestamp,
      text,
    });
    transaction.askedAt = timestamp;
    transaction.unreadReplies = 0;
    transaction.pendingReply = {
      dueAt: new Date(now.getTime() + replyDelay()).toISOString(),
      category: transaction.proposedCategory,
      memo: transaction.memo,
    };
    transaction.readiness = Readiness.WaitingOnClient;
    transaction.suggestedForBulk = false;
    addLog(state, {
      clientId: transaction.clientId,
      actor: LogActor.Accountant,
      title: `Client Question Sent (${transaction.cleanMerchant})`,
      detail: "Parked in Waiting on Client so other transactions stay unblocked.",
    });
    return transaction;
  });
}

export function simulateClientReply(id: string) {
  return store.update((state) => {
    const transaction = requireTransaction(state, id);
    if (transaction.readiness !== Readiness.WaitingOnClient) {
      throw invalidState("Ask the client a question before simulating a reply.");
    }
    deliverReply(state, transaction, new Date().toISOString());
    return transaction;
  });
}
