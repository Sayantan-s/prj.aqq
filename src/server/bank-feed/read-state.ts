import { LogActor, MessageSender, Readiness } from "@/lib/bank-feed/enums";
import { addLog } from "./activity-log";
import { requireClient } from "./guards";
import { scriptedReply } from "./demo-script";
import type { DemoState, StoredTransaction } from "./state";
import { store } from "./store";

export function deliverReply(state: DemoState, transaction: StoredTransaction, timestamp: string) {
  const client = requireClient(transaction.clientId);
  const { text, suggestion } = scriptedReply(transaction);
  const message = {
    id: crypto.randomUUID(),
    sender: MessageSender.Client,
    senderName: client.contactName,
    timestamp,
    text,
  };
  const asked = transaction.pendingReply;
  transaction.pendingReply = null;
  transaction.clientMessages.push(message);
  transaction.unreadReplies += 1;
  state.inbox.push({
    clientId: client.id,
    clientName: client.name,
    transactionId: transaction.id,
    merchant: transaction.cleanMerchant,
    message,
  });
  addLog(state, {
    clientId: client.id,
    actor: LogActor.Accountant,
    title: `Client Replied (${client.name})`,
    detail: `${client.contactName}: "${text}"`,
  });

  // The accountant may have moved the row on while the reply was coming. Keep their work.
  if (transaction.readiness !== Readiness.WaitingOnClient) return;
  transaction.readiness = Readiness.ClientReplied;
  if (!suggestion) return;
  if (!asked || asked.category === transaction.proposedCategory)
    transaction.proposedCategory = suggestion.category;
  if (!asked || asked.memo === transaction.memo) transaction.memo = suggestion.memo;
}

/** Reads the state, first delivering any reply whose time has come. */
export async function readState() {
  const now = new Date().toISOString();
  const due = (state: DemoState) =>
    state.transactions
      .flatMap((transaction) =>
        transaction.pendingReply && transaction.pendingReply.dueAt <= now
          ? [{ transaction, at: transaction.pendingReply.dueAt }]
          : [],
      )
      .toSorted((a, b) => a.at.localeCompare(b.at));

  const state = await store.read();
  if (due(state).length === 0) return state;
  return store.update((draft) => {
    for (const { transaction, at } of due(draft)) deliverReply(draft, transaction, at);
    return draft;
  });
}
