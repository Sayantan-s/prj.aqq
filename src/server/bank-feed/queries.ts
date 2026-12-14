import type { ClientSummary } from "@/lib/bank-feed/contracts";
import { ActionType, CorrectionStatus, Readiness, SyncStatus } from "@/lib/bank-feed/enums";
import { requireAccount, requireClient, requireTransaction } from "./guards";
import { readState } from "./read-state";
import { CLIENT_PROFILES } from "./seed/clients";

export async function listClients(): Promise<ClientSummary[]> {
  const state = await readState();
  return CLIENT_PROFILES.map((client) => {
    const accounts = state.accounts.filter((a) => a.clientId === client.id);
    const rows = state.transactions.filter((t) => t.clientId === client.id);
    const count = (readiness: Readiness) => rows.filter((t) => t.readiness === readiness).length;
    return {
      ...client,
      stats: {
        pulledCount: accounts.reduce((sum, a) => sum + a.aqqruePulledCount, 0),
        qboForReviewCount: accounts.reduce((sum, a) => sum + a.qboForReviewCount, 0),
        accountCount: accounts.length,
        incompleteAccountCount: accounts.filter((a) => a.syncStatus === SyncStatus.IncompletePull)
          .length,
        matchChoiceCount: count(Readiness.NeedsChoice),
        qboFaultCount: count(Readiness.MatchPending),
        clearedCount: rows.filter((t) => t.qboBankRowCleared).length,
        needsInputCount: rows.filter(
          (t) =>
            t.readiness === Readiness.WaitingOnClient ||
            (t.readiness === Readiness.MissingDocument && t.proposedAction !== ActionType.Split),
        ).length,
        waitingCount: count(Readiness.WaitingOnClient),
        unreadReplyCount: count(Readiness.ClientReplied),
        correctionDraftCount: rows.filter((t) => t.correction?.status === CorrectionStatus.Draft)
          .length,
      },
      nextReplyTransactionId: rows.find((t) => t.readiness === Readiness.ClientReplied)?.id ?? null,
    };
  });
}

export async function listAccounts(clientId: string) {
  requireClient(clientId);
  return (await readState()).accounts.filter((a) => a.clientId === clientId);
}

export async function listTransactions(
  clientId: string,
  filter: { accountId?: string; readiness?: Readiness[] },
) {
  requireClient(clientId);
  const state = await readState();
  if (filter.accountId !== undefined) requireAccount(state, clientId, filter.accountId);
  return state.transactions.filter(
    (t) =>
      t.clientId === clientId &&
      (filter.accountId === undefined || t.accountId === filter.accountId) &&
      (filter.readiness === undefined || filter.readiness.includes(t.readiness)),
  );
}

export async function listSyncLogs(clientId: string, limit = 50) {
  requireClient(clientId);
  return (await readState()).logs.filter((l) => l.clientId === clientId).slice(0, limit);
}

export async function getTransaction(id: string) {
  return requireTransaction(await readState(), id);
}
