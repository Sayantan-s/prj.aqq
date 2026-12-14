import { CLIENT_PROFILES } from "./seed/clients";
import { store } from "./store";

export async function resetDemo() {
  const { seedId, seededAt, accounts, transactions, logs } = await store.reset();
  return {
    seedId,
    seededAt,
    counts: {
      clients: CLIENT_PROFILES.length,
      accounts: accounts.length,
      transactions: transactions.length,
      logs: logs.length,
    },
  };
}
