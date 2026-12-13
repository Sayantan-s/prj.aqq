import {
  type Account,
  type IncomingMessage,
  type SyncLog,
  type Transaction,
  transactionSchema,
} from "@/lib/bank-feed/contracts";
import type { BankTransaction } from "@/lib/types";
import {
  INITIAL_ACCOUNTS,
  INITIAL_SYNC_LOGS,
  INITIAL_TRANSACTIONS,
  MISSING_SYNC_ROWS,
} from "./seed-data";

export const SCHEMA_VERSION = 2;

/** A reply on its way. Remembers the proposal when asked, so later edits aren't overwritten. */
interface PendingReply {
  dueAt: string;
  category: Transaction["proposedCategory"];
  memo: string;
}

/** A transaction plus the demo's scripting, which must never reach the client. */
export interface StoredTransaction extends Transaction {
  faultTriggerOnApprove: "partial_match_fail" | null;
  pendingReply: PendingReply | null;
}

export interface DemoState {
  schemaVersion: number;
  /** Changes on every seed or reset, so in-flight work can tell the state was replaced. */
  seedId: string;
  seededAt: string;
  nextQboEntryNumber: number;
  accounts: Account[];
  transactions: StoredTransaction[];
  /** Newest first. */
  logs: SyncLog[];
  /** Every client reply since the seed, oldest first. A poll cursor is a position in this list. */
  inbox: IncomingMessage[];
}

const MINUTES_PER_UNIT = { m: 1, h: 60, d: 1440 };

/** Turns seed labels such as "2 mins ago" or "Sent 18h ago" into a timestamp. */
function fromLabel(label: string, now: Date) {
  const match = /^(?:Sent )?(\d+) ?(m|h|d)(?:ins?)? ago$/i.exec(label);
  let minutes: number;
  if (match) minutes = Number(match[1]) * MINUTES_PER_UNIT[match[2] as "m" | "h" | "d"];
  else if (/just now$/i.test(label)) minutes = 0;
  else if (label === "Yesterday") minutes = MINUTES_PER_UNIT.d;
  else throw new Error(`Unrecognised time label in seed data: "${label}"`);
  return new Date(now.getTime() - minutes * 60_000).toISOString();
}

function toStored(raw: BankTransaction, now: Date): StoredTransaction {
  const transaction = transactionSchema.parse({
    ...raw,
    suggestedForBulk: raw.selectedForBulk,
    priorNote: raw.priorNote ?? null,
    rememberRule: raw.rememberRule ?? false,
    matchCandidates: raw.matchCandidates ?? [],
    selectedMatchId: raw.selectedMatchId ?? null,
    savedTask: raw.savedTask ?? null,
    reportAttached: raw.reportAttached ?? false,
    reportFileName: raw.reportFileName ?? null,
    splitLines: raw.splitLines ?? [],
    clientMessages: (raw.clientMessages ?? []).map((message) => ({
      ...message,
      timestamp: fromLabel(message.timestamp, now),
    })),
    askedAt: raw.askedAgoLabel ? fromLabel(raw.askedAgoLabel, now) : null,
    qboEntryId: raw.qboEntryId ?? null,
    qboCheckStatus: raw.qboCheckStatus ?? null,
    qboSyncNote: raw.qboSyncNote ?? null,
  });
  return {
    ...transaction,
    faultTriggerOnApprove: raw.faultTriggerOnApprove ?? null,
    pendingReply: null,
  };
}

export function buildSeed(now = new Date()): DemoState {
  return {
    schemaVersion: SCHEMA_VERSION,
    seedId: crypto.randomUUID(),
    seededAt: now.toISOString(),
    nextQboEntryNumber: 10_001,
    accounts: Object.entries(INITIAL_ACCOUNTS).flatMap(([clientId, accounts]) =>
      accounts.map((account) => ({
        ...account,
        clientId,
        lastCheckedAt: fromLabel(account.lastCheckedAt, now),
        syncStatus: account.syncStatus as Account["syncStatus"],
        faultReason: account.faultReason ?? null,
      })),
    ),
    transactions: INITIAL_TRANSACTIONS.map((raw) => toStored(raw, now)),
    logs: INITIAL_SYNC_LOGS.map((log) => ({ ...log, timestamp: fromLabel(log.timestamp, now) })),
    inbox: [],
  };
}

/** Rows QuickBooks has that the first pull dropped. */
export function missingRows(clientId: string, accountId: string) {
  const now = new Date();
  return (MISSING_SYNC_ROWS[`${clientId}:${accountId}`] ?? []).map((raw) => toStored(raw, now));
}
