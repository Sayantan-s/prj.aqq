import type { Transaction, UpdateTransactionRequest } from "./contracts";
import type { InFlightStatus, Readiness, SaveTiming } from "./enums";

/** A transaction as the screen shows it: unsaved edits applied, plus states only the browser has. */
export interface FeedRow extends Omit<Transaction, "readiness"> {
  readiness: Readiness | InFlightStatus;
  selectedForBulk: boolean;
}

export type EditRow = (id: string, patch: UpdateTransactionRequest, timing?: SaveTiming) => void;
