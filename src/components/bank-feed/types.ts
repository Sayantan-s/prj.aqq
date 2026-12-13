import type { Transaction, UpdateTransactionRequest } from "@/lib/api";

/** A transaction as the screen shows it: unsaved edits applied, plus states only the client has. */
export interface FeedRow extends Omit<Transaction, "readiness"> {
  readiness: Transaction["readiness"] | "syncing_to_qbo" | "undoing_qbo";
  selectedForBulk: boolean;
}

/** Typing waits for a pause before saving; a choice, such as a category, saves at once. */
export type EditRow = (
  id: string,
  patch: UpdateTransactionRequest,
  when?: "now" | "after-typing",
) => void;
