import { parseContact } from "@/lib/bank-feed/contact";
import { formatMoney } from "@/lib/bank-feed/money";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import type { ClientSummary, Conversation } from "@/lib/api";
import { InFlightStatus, Readiness } from "@/lib/bank-feed/enums";

/** What a chat is about. A row nobody has written about yet has no conversation on the server. */
export type Topic = Pick<
  Conversation,
  | "transactionId"
  | "clientId"
  | "clientName"
  | "contactName"
  | "merchant"
  | "amount"
  | "date"
  | "proposedAction"
  | "proposedCategory"
> & { readiness: FeedRow["readiness"] };

export function toTopic(row: FeedRow, client: ClientSummary): Topic {
  return {
    transactionId: row.id,
    clientId: client.id,
    clientName: client.name,
    contactName: client.contactName,
    merchant: row.cleanMerchant,
    amount: row.amount,
    date: row.date,
    readiness: row.readiness,
    proposedAction: row.proposedAction,
    proposedCategory: row.proposedCategory,
  };
}

const shortDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
export const formatDate = (isoDate: string) => shortDate.format(new Date(isoDate));

export function draftQuestion({ contactName, amount, merchant, date }: Topic) {
  const { greeting } = parseContact(contactName);
  return `Hi ${greeting}, what was the $${formatMoney(amount)} ${merchant} charge on ${formatDate(date)} for?`;
}

const STATUS_LABELS: Record<Topic["readiness"], string> = {
  [Readiness.Ready]: "Ready to approve",
  [Readiness.NeedsChoice]: "Needs a match",
  [Readiness.MissingDocument]: "Needs info",
  [Readiness.WaitingOnClient]: "Waiting on client",
  [Readiness.ClientReplied]: "Replied, ready to review",
  [Readiness.MatchPending]: "In QuickBooks, match pending",
  [Readiness.Cleared]: "Cleared in QuickBooks",
  [InFlightStatus.Syncing]: "Posting to QuickBooks",
  [InFlightStatus.Undoing]: "Undoing in QuickBooks",
};
export const statusLabel = (readiness: Topic["readiness"]) => STATUS_LABELS[readiness];
