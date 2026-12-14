import type { SplitLine, Transaction, UpdateTransactionRequest } from "@/lib/api";
import { type InFlightStatus, Readiness } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";

/** "Remember" is about future charges, so on its own it isn't an edit. The server agrees. */
const changesEntry = (draft: UpdateTransactionRequest = {}) =>
  Object.entries(draft).some(([key, value]) => key !== "rememberRule" && value !== undefined);

/** Lays what only the browser knows over a saved transaction. */
export function toFeedRow(
  transaction: Transaction,
  {
    draft,
    inFlight,
    ticked = transaction.suggestedForBulk,
  }: {
    draft: UpdateTransactionRequest | undefined;
    inFlight: InFlightStatus | undefined;
    ticked: boolean | undefined;
  },
): FeedRow {
  return {
    ...transaction,
    ...draft,
    // The editor gives every line an id, though the API lets new ones omit it.
    splitLines: (draft?.splitLines as SplitLine[] | undefined) ?? transaction.splitLines,
    userEdited: transaction.userEdited || changesEntry(draft),
    readiness: inFlight ?? transaction.readiness,
    selectedForBulk: !inFlight && transaction.readiness === Readiness.Ready && ticked,
  };
}
