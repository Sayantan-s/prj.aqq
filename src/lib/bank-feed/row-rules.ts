import type { ClientMessage } from "./contracts";
import { ActionType, InFlightStatus, type MessageSender, QboCheckStatus, Readiness } from "./enums";
import type { FeedRow } from "./feed-row";

/*
 * Questions several screens ask about a row. The server checks again before it posts anything:
 * see `approvalProblem`.
 */

type WithReadiness = Pick<FeedRow, "readiness">;

/** Waiting for the accountant or the client to supply something. */
export const needsReview = ({ readiness }: WithReadiness) =>
  readiness === Readiness.NeedsChoice ||
  readiness === Readiness.MissingDocument ||
  readiness === Readiness.WaitingOnClient ||
  readiness === Readiness.ClientReplied;

/** Cleared, or being undone, which it stays until QuickBooks confirms. */
export const isCleared = ({ readiness }: WithReadiness) =>
  readiness === Readiness.Cleared || readiness === InFlightStatus.Undoing;

/** Posted, so it can't be edited. A row that is still posting can't be either, but may come back. */
export const isPosted = (row: WithReadiness) =>
  isCleared(row) || row.readiness === Readiness.MatchPending;

export const isPostedOrPosting = (row: WithReadiness) =>
  isPosted(row) || row.readiness === InFlightStatus.Syncing;

/** A ready expense that fits a recurring pattern, so it can be approved in bulk. */
export const isRoutine = ({
  readiness,
  proposedAction,
}: Pick<FeedRow, "readiness" | "proposedAction">) =>
  readiness === Readiness.Ready && proposedAction === ActionType.Categorize;

export const isSelectedForBulk = (row: Pick<FeedRow, "readiness" | "selectedForBulk">) =>
  row.readiness === Readiness.Ready && row.selectedForBulk;

/** QuickBooks never answered, so the post has to be checked rather than finished. */
export const isUnconfirmed = ({ qboCheckStatus }: Pick<FeedRow, "qboCheckStatus">) =>
  qboCheckStatus === QboCheckStatus.UnconfirmedTimeout;

export const needsReport = ({
  savedTask,
  reportAttached,
}: Pick<FeedRow, "savedTask" | "reportAttached">) => savedTask !== null && !reportAttached;

type WithSplit = Pick<FeedRow, "amount" | "splitLines">;

export const splitTotal = ({ splitLines }: Pick<FeedRow, "splitLines">) =>
  splitLines.reduce((sum, line) => sum + Number(line.amount || 0), 0);

/** What the lines still have to cover. Negative when they go over. */
export const splitRemainder = (row: WithSplit) =>
  Number((Math.abs(row.amount) - splitTotal(row)).toFixed(2));

export const isSplitBalanced = (row: WithSplit) =>
  row.splitLines.length > 0 && Math.abs(splitRemainder(row)) < 0.01;

export const selectedMatch = ({
  matchCandidates,
  selectedMatchId,
}: Pick<FeedRow, "matchCandidates" | "selectedMatchId">) =>
  matchCandidates.find((candidate) => candidate.id === selectedMatchId);

export const lastMessageFrom = (sender: MessageSender, messages: ClientMessage[]) =>
  messages.findLast((message) => message.sender === sender);

export function canApprove(row: FeedRow) {
  if (row.readiness !== Readiness.Ready && row.readiness !== Readiness.ClientReplied) return false;
  if (row.vendorName.trim() === "") return false;
  if (row.proposedAction === ActionType.Split) return isSplitBalanced(row) && !needsReport(row);
  if (row.proposedAction === ActionType.Match) return Boolean(row.selectedMatchId);
  return true;
}
