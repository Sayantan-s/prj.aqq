import type { Account } from "@/lib/bank-feed/contracts";
import { ErrorCode, Readiness } from "@/lib/bank-feed/enums";
import { ApiException } from "../errors";
import { CLIENT_PROFILES } from "./seed/clients";
import type { DemoState, StoredTransaction } from "./state";

/* Finds what a request names, or fails with the error the accountant should see. */

export function invalidState(message: string) {
  return new ApiException(ErrorCode.InvalidState, message);
}

export function requireClient(clientId: string) {
  const client = CLIENT_PROFILES.find((c) => c.id === clientId);
  if (!client) throw new ApiException(ErrorCode.NotFound, `Client "${clientId}" was not found.`);
  return client;
}

export function requireAccount(state: DemoState, clientId: string, accountId: string): Account {
  requireClient(clientId);
  const account = state.accounts.find((a) => a.clientId === clientId && a.id === accountId);
  if (!account) throw new ApiException(ErrorCode.NotFound, `Account "${accountId}" was not found.`);
  return account;
}

export function requireTransaction(state: DemoState, id: string): StoredTransaction {
  const transaction = state.transactions.find((t) => t.id === id);
  if (!transaction)
    throw new ApiException(ErrorCode.NotFound, `Transaction "${id}" was not found.`);
  return transaction;
}

export function requireEditable(transaction: StoredTransaction) {
  if (
    transaction.readiness === Readiness.Cleared ||
    transaction.readiness === Readiness.MatchPending
  ) {
    throw invalidState("This transaction is already in QuickBooks, so it can't be changed.");
  }
}

export function requireCleared(state: DemoState, id: string) {
  const transaction = requireTransaction(state, id);
  if (transaction.readiness !== Readiness.Cleared) {
    throw invalidState("This transaction hasn't cleared in QuickBooks.");
  }
  return transaction;
}
