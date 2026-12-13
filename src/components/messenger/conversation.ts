import { formatMoney } from "@/components/bank-feed/format";
import type { FeedRow } from "@/components/bank-feed/types";
import type { ClientSummary, Conversation } from "@/lib/api";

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

/** Splits "Maya Chen (Founder)" into its parts. */
export function parseContact(contactName: string) {
  const [, name, role] = /^(.*?)(?: \((.*)\))?$/.exec(contactName) ?? [];
  const person = name || contactName;
  const words = person.replace(/^Dr\. /, "").split(" ");
  return {
    name: person,
    role,
    // "Dr. Kim", but "Maya".
    greeting: person.startsWith("Dr. ") ? `Dr. ${words.at(-1)}` : words[0],
    initials: words
      .map((word) => word[0])
      .join("")
      .slice(0, 2),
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

const STATUS: Record<Topic["readiness"], string> = {
  ready: "Ready to approve",
  needs_choice: "Needs a match",
  missing_document: "Needs info",
  waiting_on_client: "Waiting on client",
  client_replied: "Replied, ready to review",
  partial_qbo_match_pending: "In QuickBooks, match pending",
  cleared_in_qbo: "Cleared in QuickBooks",
  syncing_to_qbo: "Posting to QuickBooks",
  undoing_qbo: "Undoing in QuickBooks",
};
export const statusLabel = (readiness: Topic["readiness"]) => STATUS[readiness];

/** Once posted, a row can't be changed, so there is nothing left to ask. */
export const isClosed = (readiness: Topic["readiness"]) =>
  readiness === "cleared_in_qbo" ||
  readiness === "partial_qbo_match_pending" ||
  readiness === "syncing_to_qbo" ||
  readiness === "undoing_qbo";
