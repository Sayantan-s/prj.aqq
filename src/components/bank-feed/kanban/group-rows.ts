import { ActionType, CorrectionStatus, Readiness } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { isCleared, isRoutine } from "@/lib/bank-feed/row-rules";

const canResume = (row: FeedRow) =>
  row.readiness === Readiness.ClientReplied ||
  (row.readiness === Readiness.Ready && row.proposedAction !== ActionType.Categorize);

const needsJudgment = ({ readiness }: FeedRow) =>
  readiness === Readiness.NeedsChoice || readiness === Readiness.MissingDocument;

/** Sorts the feed into the board's columns. Routine rows stay above the board. */
export const groupRows = (rows: FeedRow[]) => ({
  routine: rows.filter(isRoutine),
  matchFaults: rows.filter((row) => row.readiness === Readiness.MatchPending),
  resumable: rows.filter(canResume),
  needsJudgment: rows.filter(needsJudgment),
  correctionDrafts: rows.filter((row) => row.correction?.status === CorrectionStatus.Draft),
  waiting: rows.filter((row) => row.readiness === Readiness.WaitingOnClient),
  cleared: rows.filter(isCleared),
});
