import type { Account, IncomingMessage, SyncLog, Transaction } from "@/lib/bank-feed/contracts";
import type { InjectedFault } from "./seed/types";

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
