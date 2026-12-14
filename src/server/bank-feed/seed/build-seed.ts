import { categorySchema, transactionSchema } from "@/lib/bank-feed/contracts";
import { Readiness } from "@/lib/bank-feed/enums";
import { type DemoState, newQboEntry, SCHEMA_VERSION, type StoredTransaction } from "../state";
import { SEED_CLIENTS } from "./clients";
import { buildMissingRows, buildRoutineRows } from "./routine-rows";
import type { SeedAccount, SeedTransaction } from "./types";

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

const toAccount = ({ pulledCount, ...account }: SeedAccount, now: Date) => ({
  ...account,
  aqqruePulledCount: pulledCount,
  lastCheckedAt: fromLabel(account.lastCheckedAt, now),
  faultReason: account.faultReason ?? null,
});

export function buildSeed(now = new Date()): DemoState {
  // Scenarios first, so a client's own rows lead its feed.
  const rows = [
    ...SEED_CLIENTS.flatMap((client) => client.scenarios),
    ...SEED_CLIENTS.flatMap(buildRoutineRows),
  ];
  return {
    schemaVersion: SCHEMA_VERSION,
    seedId: crypto.randomUUID(),
    seededAt: now.toISOString(),
    nextQboEntryNumber: 10_001,
    accounts: SEED_CLIENTS.flatMap((client) =>
      client.accounts.map((account) => toAccount(account, now)),
    ),
    transactions: rows.map((row) => toStored(row, now)),
    logs: SEED_CLIENTS.flatMap((client) =>
      client.logs.map((log) => ({ ...log, timestamp: fromLabel(log.timestamp, now) })),
    ),
    inbox: [],
  };
}

/** Rows QuickBooks has that the first pull dropped. */
export function missingRows(clientId: string, accountId: string) {
  const client = SEED_CLIENTS.find(({ profile }) => profile.id === clientId);
  const now = new Date();
  return client ? buildMissingRows(client, accountId).map((row) => toStored(row, now)) : [];
}
