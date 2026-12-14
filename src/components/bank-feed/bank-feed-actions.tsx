"use client";

import { createContext, type ReactNode, use } from "react";
import type { CorrectionRequest, Transaction, UpdateTransactionRequest } from "@/lib/api";
import type { EditRow } from "@/lib/bank-feed/feed-row";

/** Each resolves once QuickBooks has answered, or to null if the request failed. */
export interface UndoActions {
  undo: (id: string, overwriteSyncToken?: string) => Promise<unknown>;
  acceptQboVersion: (id: string, syncToken: string) => Promise<unknown>;
  saveCorrection: (id: string, correction: CorrectionRequest) => Promise<Transaction | null>;
  discardCorrection: (id: string) => Promise<unknown>;
  approveCorrection: (id: string) => Promise<unknown>;
}

/**
 * What the accountant can do to the open client's feed. Failures are reported as toasts by the
 * action itself; a boolean says whether it worked.
 */
export interface BankFeedActions extends UndoActions {
  openTransaction: (id: string) => void;
  askClient: (id: string) => void;
  showTable: () => void;
  edit: EditRow;
  /** Makes the same edit to a merchant's other routine rows. */
  editCluster: (ids: string[], patch: UpdateTransactionRequest, merchant: string) => void;
  approve: (ids: string[]) => Promise<boolean>;
  /** Like `approve`, but the bulk buttons show its progress and an open row stays open. */
  approveBatch: (ids: string[]) => Promise<boolean>;
  finishMatch: (id: string) => Promise<boolean>;
  recheck: (id: string) => Promise<boolean>;
  attachPayrollReport: (id: string) => Promise<void>;
  /** Rejects on failure, which is how a refresh button knows not to say "Synced". */
  pullAccount: (accountId: string) => Promise<void>;
}

const BankFeedActionsContext = createContext<BankFeedActions | null>(null);

export function BankFeedActionsProvider({
  actions,
  children,
}: {
  actions: BankFeedActions;
  children: ReactNode;
}) {
  return <BankFeedActionsContext value={actions}>{children}</BankFeedActionsContext>;
}

export function useBankFeedActions(): BankFeedActions {
  const actions = use(BankFeedActionsContext);
  if (!actions) throw new Error("useBankFeedActions needs a BankFeedActionsProvider above it.");
  return actions;
}
