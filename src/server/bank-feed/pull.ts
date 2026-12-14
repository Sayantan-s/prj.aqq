import { LogActor, SyncStatus } from "@/lib/bank-feed/enums";
import { addLog } from "./activity-log";
import { requireAccount } from "./guards";
import { LATENCY_MS } from "./demo-script";
import { missingRows } from "./seed/build-seed";
import { updateAfterDelay } from "./update-after-delay";

export function pullAccount(clientId: string, accountId: string) {
  return updateAfterDelay(LATENCY_MS.pull, (state) => {
    const account = requireAccount(state, clientId, accountId);
    const present = new Set(state.transactions.map((t) => t.id));
    const recovered = missingRows(clientId, accountId).filter((t) => !present.has(t.id));
    state.transactions.unshift(...recovered);

    // Count what is really here, so a remaining gap would still show.
    account.aqqruePulledCount = state.transactions.filter(
      (t) => t.clientId === clientId && t.accountId === accountId,
    ).length;
    account.lastCheckedAt = new Date().toISOString();
    if (account.aqqruePulledCount >= account.qboForReviewCount) {
      account.syncStatus = recovered.length > 0 ? SyncStatus.Synced : SyncStatus.NoNewRows;
      account.faultReason = null;
    }

    const counts = `${account.aqqruePulledCount}/${account.qboForReviewCount} rows`;
    addLog(state, {
      clientId,
      actor: LogActor.AqqrueSync,
      title:
        recovered.length > 0
          ? `${account.name} Pull Recovered (${counts})`
          : `${account.name} Checked (${counts})`,
      detail:
        recovered.length > 0
          ? `Added ${recovered.length} missing row(s) and kept all existing edits.`
          : "QuickBooks has no new rows.",
    });
    return { account, recoveredTransactions: recovered };
  });
}
