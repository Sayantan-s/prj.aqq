import {
  type Account,
  categorySchema,
  type IncomingMessage,
  type SyncLog,
  type Transaction,
  transactionSchema,
} from "@/lib/bank-feed/contracts";
import { Readiness } from "@/lib/bank-feed/enums";
import type { InjectedFault, SeedTransaction } from "./seed-types";
import {
  ACCOUNT_BLUEPRINTS,
  INITIAL_SYNC_LOGS,
  INITIAL_TRANSACTIONS,
  MISSING_SYNC_ROWS,
} from "./seed-data";

export const SCHEMA_VERSION = 4;

/** A reply on its way. Remembers the proposal when asked, so later edits aren't overwritten. */
interface PendingReply {
  dueAt: string;
  category: Transaction["proposedCategory"];
  memo: string;
}

/** The entry as QuickBooks holds it now, which people can change without Aqqrue knowing. */
export interface QboEntry {
  /** QuickBooks changes this on every edit. */
  syncToken: string;
  vendor: string;
  category: Transaction["proposedCategory"];
  memo: string;
  splitLines: Transaction["splitLines"];
  editedBy: string;
  editedAt: string;
  reconciledThrough: string | null;
}

/** A transaction plus the demo's scripting, which must never reach the client. */
export interface StoredTransaction extends Transaction {
  faultTriggerOnApprove: InjectedFault | null;
  pendingReply: PendingReply | null;
  /** Client messages the accountant hasn't opened. */
  unreadReplies: number;
  qboEntry: QboEntry | null;
  /** The version Aqqrue posted or last accepted. */
  postedSyncToken: string | null;
}

/** The entry QuickBooks holds right after Aqqrue posts the row. */
export function newQboEntry(transaction: Transaction, at: string): QboEntry {
  return {
    syncToken: "0",
    vendor: transaction.vendorName,
    category: transaction.proposedCategory,
    memo: transaction.memo,
    splitLines: structuredClone(transaction.splitLines),
    editedBy: "Aqqrue",
    editedAt: at,
    reconciledThrough: null,
  };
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

function toStored(raw: SeedTransaction, now: Date): StoredTransaction {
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
    undoBlock: null,
    correction: null,
  });
  const posted = transaction.qboEntryId ? newQboEntry(transaction, now.toISOString()) : null;
  const edit = raw.editedInQbo;
  return {
    ...transaction,
    faultTriggerOnApprove: raw.faultTriggerOnApprove ?? null,
    pendingReply: null,
    unreadReplies: transaction.readiness === Readiness.ClientReplied ? 1 : 0,
    postedSyncToken: posted && posted.syncToken,
    qboEntry: posted && {
      ...posted,
      reconciledThrough: raw.reconciledThrough ?? null,
      ...(edit && {
        syncToken: "1",
        category: categorySchema.parse(edit.proposedCategory ?? posted.category),
        memo: edit.memo ?? posted.memo,
        editedBy: edit.by,
        editedAt: fromLabel(edit.agoLabel, now),
      }),
    },
  };
}

export function buildSeed(now = new Date()): DemoState {
  return {
    schemaVersion: SCHEMA_VERSION,
    seedId: crypto.randomUUID(),
    seededAt: now.toISOString(),
    nextQboEntryNumber: 10_001,
    accounts: ACCOUNT_BLUEPRINTS.map(({ pulledCount, ...account }) => ({
      ...account,
      aqqruePulledCount: pulledCount,
      lastCheckedAt: fromLabel(account.lastCheckedAt, now),
      faultReason: account.faultReason ?? null,
    })),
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
