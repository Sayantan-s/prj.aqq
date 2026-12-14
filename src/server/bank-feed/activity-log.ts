import type { SyncLog } from "@/lib/bank-feed/contracts";
import type { DemoState } from "./state";

/** Records something the sync log shows. Newest first. */
export function addLog(state: DemoState, entry: Omit<SyncLog, "id" | "timestamp">) {
  state.logs.unshift({ id: crypto.randomUUID(), timestamp: new Date().toISOString(), ...entry });
}
