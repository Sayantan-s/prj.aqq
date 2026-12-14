import type { Account } from "./contracts";
import { SyncStatus } from "./enums";
import { ALL_ACCOUNTS } from "./place";

export const isIncomplete = ({ syncStatus }: Pick<Account, "syncStatus">) =>
  syncStatus === SyncStatus.IncompletePull;

/** Rows QuickBooks lists for review that Aqqrue doesn't have. */
export const missingRowCount = ({
  qboForReviewCount,
  aqqruePulledCount,
}: Pick<Account, "qboForReviewCount" | "aqqruePulledCount">) =>
  Math.max(0, qboForReviewCount - aqqruePulledCount);

export const isInAccountFilter = (accountId: string, selectedAccountId: string) =>
  selectedAccountId === ALL_ACCOUNTS || accountId === selectedAccountId;

/** The bank and last digits, such as "Chase ••9014". */
export function accountLabel(accounts: Account[], accountId: string) {
  const account = accounts.find((a) => a.id === accountId);
  return account ? `${account.name.split(" ")[0]} ${account.mask}` : accountId;
}
