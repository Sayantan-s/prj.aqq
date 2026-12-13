import {
  type Account,
  type ClientSummary,
  type ErrorCode,
  type Readiness,
  type SyncLog,
  toCents,
  type UpdateTransactionRequest,
} from "@/lib/bank-feed/contracts";
import { ApiException } from "../errors";
import { LATENCY_MS, PAYROLL_RATIO, payrollFileName, replyDelay, scriptedReply } from "./scripts";
import { type DemoState, missingRows, type StoredTransaction } from "./seed";
import { CLIENT_PROFILES } from "./seed-data";
import { store } from "./store";

// ---- Helpers ----

const formatMoney = (amount: number) =>
  `$${Math.abs(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function requireClient(clientId: string) {
  const client = CLIENT_PROFILES.find((c) => c.id === clientId);
  if (!client) throw new ApiException("NOT_FOUND", `Client "${clientId}" was not found.`);
  return client;
}

function requireAccount(state: DemoState, clientId: string, accountId: string): Account {
  requireClient(clientId);
  const account = state.accounts.find((a) => a.clientId === clientId && a.id === accountId);
  if (!account) throw new ApiException("NOT_FOUND", `Account "${accountId}" was not found.`);
  return account;
}

function requireTransaction(state: DemoState, id: string): StoredTransaction {
  const tx = state.transactions.find((t) => t.id === id);
  if (!tx) throw new ApiException("NOT_FOUND", `Transaction "${id}" was not found.`);
  return tx;
}

function invalidState(message: string) {
  return new ApiException("INVALID_STATE", message);
}

function requireEditable(tx: StoredTransaction) {
  if (tx.readiness === "cleared_in_qbo" || tx.readiness === "partial_qbo_match_pending") {
    throw invalidState("This transaction is already in QuickBooks, so it can't be changed.");
  }
}

function addLog(
  state: DemoState,
  clientId: string,
  actor: SyncLog["actor"],
  title: string,
  detail: string,
) {
  const timestamp = new Date().toISOString();
  state.logs.unshift({ id: crypto.randomUUID(), clientId, timestamp, actor, title, detail });
}

/**
 * Waits outside the write queue so a slow call never blocks another, then checks and writes in
 * one step. Fails if the demo was reset while waiting.
 */
async function updateAfter<T>(ms: number, mutate: (draft: DemoState) => T) {
  const { seedId } = await store.read();
  await new Promise((resolve) => setTimeout(resolve, ms));
  return store.update((draft) => {
    if (draft.seedId !== seedId) {
      throw new ApiException("DEMO_RESET", "The demo was reset while this was running.");
    }
    return mutate(draft);
  });
}

// ---- Client replies ----

function deliverReply(state: DemoState, tx: StoredTransaction, timestamp: string) {
  const client = requireClient(tx.clientId);
  const { text, suggestion } = scriptedReply(tx);
  const message = {
    id: crypto.randomUUID(),
    sender: "client" as const,
    senderName: client.contactName,
    timestamp,
    text,
  };
  const asked = tx.pendingReply;
  tx.pendingReply = null;
  tx.clientMessages.push(message);
  state.inbox.push({
    clientId: client.id,
    clientName: client.name,
    transactionId: tx.id,
    merchant: tx.cleanMerchant,
    message,
  });
  addLog(
    state,
    client.id,
    "accountant",
    `Client Replied (${client.name})`,
    `${client.contactName}: "${text}"`,
  );

  // The accountant may have moved the row on while the reply was coming. Keep their work.
  if (tx.readiness !== "waiting_on_client") return;
  tx.readiness = "client_replied";
  if (!suggestion) return;
  if (!asked || asked.category === tx.proposedCategory) tx.proposedCategory = suggestion.category;
  if (!asked || asked.memo === tx.memo) tx.memo = suggestion.memo;
}

/** Reads the state, first delivering any reply whose time has come. */
async function readState() {
  const now = new Date().toISOString();
  const due = (state: DemoState) =>
    state.transactions
      .flatMap((tx) =>
        tx.pendingReply && tx.pendingReply.dueAt <= now ? [{ tx, at: tx.pendingReply.dueAt }] : [],
      )
      .toSorted((a, b) => a.at.localeCompare(b.at));

  const state = await store.read();
  if (due(state).length === 0) return state;
  return store.update((draft) => {
    for (const { tx, at } of due(draft)) deliverReply(draft, tx, at);
    return draft;
  });
}

/**
 * Returns replies that arrived after the cursor. Without one, or with one from before a reset,
 * returns only a fresh cursor, so old messages never show up as new.
 */
export async function listIncomingMessages(after?: string) {
  const { seedId, inbox } = await readState();
  const [cursorSeed, position] = after?.split(":") ?? [];
  const seen =
    cursorSeed === seedId && /^\d+$/.test(position ?? "") ? Number(position) : inbox.length;
  return { cursor: `${seedId}:${inbox.length}`, messages: inbox.slice(seen) };
}

// ---- Reads ----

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
        incompleteAccountCount: accounts.filter((a) => a.syncStatus === "incomplete_pull").length,
        matchChoiceCount: count("needs_choice"),
        qboFaultCount: count("partial_qbo_match_pending"),
        needsInputCount: rows.filter(
          (t) =>
            t.readiness === "waiting_on_client" ||
            (t.readiness === "missing_document" && t.proposedAction !== "split"),
        ).length,
        unreadReplyCount: count("client_replied"),
      },
      nextReplyTransactionId: rows.find((t) => t.readiness === "client_replied")?.id ?? null,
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

// ---- Review ----

/** Works out readiness after an edit. Confidence is deliberately not an input. */
function readinessAfterEdit(tx: StoredTransaction, patch: UpdateTransactionRequest): Readiness {
  // A row in a client conversation stays there; approval checks its match and split itself.
  if (tx.readiness === "waiting_on_client" || tx.readiness === "client_replied") {
    return tx.readiness;
  }
  if (tx.proposedAction === "match") return tx.selectedMatchId ? "ready" : "needs_choice";

  if (tx.proposedAction === "split") {
    if (tx.savedTask && !tx.reportAttached) return "missing_document";
    if (tx.readiness !== "missing_document") return "ready";
    const explained = tx.splitLines.every((line) => line.category !== "Uncategorized Expense");
    return explained ? "ready" : "missing_document";
  }

  const uncategorized = tx.proposedCategory === "Uncategorized Expense";
  if (tx.readiness === "needs_choice") return uncategorized ? "missing_document" : "ready";
  // Only choosing a category supplies the missing information; editing a memo does not.
  if (tx.readiness === "missing_document" && patch.proposedCategory && !uncategorized) {
    return "ready";
  }
  return tx.readiness;
}

export function updateTransaction(id: string, patch: UpdateTransactionRequest) {
  return store.update((state) => {
    const tx = requireTransaction(state, id);
    requireEditable(tx);

    const { splitLines, selectedMatchId } = patch;
    if (selectedMatchId && !tx.matchCandidates.some((c) => c.id === selectedMatchId)) {
      throw new ApiException("INVALID_REQUEST", "That match isn't one of this row's candidates.");
    }

    tx.proposedAction = patch.proposedAction ?? tx.proposedAction;
    tx.proposedCategory = patch.proposedCategory ?? tx.proposedCategory;
    tx.vendorName = patch.vendorName ?? tx.vendorName;
    tx.memo = patch.memo ?? tx.memo;
    tx.rememberRule = patch.rememberRule ?? tx.rememberRule;
    if (selectedMatchId !== undefined) tx.selectedMatchId = selectedMatchId;
    if (splitLines) {
      tx.splitLines = splitLines.map((line) => ({ ...line, id: line.id ?? crypto.randomUUID() }));
    } else if (
      patch.proposedAction === "split" &&
      tx.splitLines.length === 0 &&
      (!tx.savedTask || tx.reportAttached)
    ) {
      tx.splitLines = [
        {
          id: crypto.randomUUID(),
          category: tx.proposedCategory,
          memo: tx.memo,
          amount: Math.abs(tx.amount),
        },
      ];
    }

    const onlyRememberRule = Object.entries(patch).every(
      ([key, value]) => key === "rememberRule" || value === undefined,
    );
    if (!onlyRememberRule) tx.userEdited = true;
    tx.readiness = readinessAfterEdit(tx, patch);
    return tx;
  });
}

export function askClient(id: string, text: string) {
  return store.update((state) => {
    const tx = requireTransaction(state, id);
    requireEditable(tx);
    const now = new Date();
    const timestamp = now.toISOString();
    tx.clientMessages.push({
      id: crypto.randomUUID(),
      sender: "accountant",
      senderName: "You (Accountant)",
      timestamp,
      text,
    });
    tx.askedAt = timestamp;
    tx.pendingReply = {
      dueAt: new Date(now.getTime() + replyDelay()).toISOString(),
      category: tx.proposedCategory,
      memo: tx.memo,
    };
    tx.readiness = "waiting_on_client";
    tx.suggestedForBulk = false;
    addLog(
      state,
      tx.clientId,
      "accountant",
      `Client Question Sent (${tx.cleanMerchant})`,
      "Parked in Waiting on Client so other transactions stay unblocked.",
    );
    return tx;
  });
}

export function attachPayrollReport(id: string) {
  return store.update((state) => {
    const tx = requireTransaction(state, id);
    requireEditable(tx);
    if (!tx.savedTask || tx.proposedAction !== "split") {
      throw invalidState("This row isn't a split with a saved payroll task.");
    }
    const total = toCents(Math.abs(tx.amount));
    const wages = Math.round(total * PAYROLL_RATIO.wages);
    const taxes = Math.round(total * PAYROLL_RATIO.taxes);
    tx.splitLines = [
      {
        id: `${id}-wages`,
        category: "Payroll: Wages & Salaries",
        memo: "Gross employee wages",
        amount: wages / 100,
      },
      {
        id: `${id}-taxes`,
        category: "Payroll: Employer Taxes",
        memo: "FICA / FUTA / SUTA",
        amount: taxes / 100,
      },
      {
        id: `${id}-benefits`,
        category: "Payroll: Benefits & 401(k)",
        memo: "401(k) match & health",
        amount: (total - wages - taxes) / 100,
      },
    ];
    tx.reportAttached = true;
    tx.reportFileName = payrollFileName(tx.cleanMerchant);
    tx.userEdited = true;
    tx.readiness = "ready";
    addLog(
      state,
      tx.clientId,
      "aqqrue_sync",
      `Saved Task Ran: ${tx.savedTask.name}`,
      `Parsed ${tx.reportFileName} into 3 balanced lines totalling ${formatMoney(tx.amount)}.`,
    );
    return tx;
  });
}

// ---- QuickBooks ----

export function pullAccount(clientId: string, accountId: string) {
  return updateAfter(LATENCY_MS.pull, (state) => {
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
      account.syncStatus = recovered.length > 0 ? "synced" : "no_new_rows";
      account.faultReason = null;
    }

    const counts = `${account.aqqruePulledCount}/${account.qboForReviewCount} rows`;
    addLog(
      state,
      clientId,
      "aqqrue_sync",
      recovered.length > 0
        ? `${account.name} Pull Recovered (${counts})`
        : `${account.name} Checked (${counts})`,
      recovered.length > 0
        ? `Added ${recovered.length} missing row(s) and kept all existing edits.`
        : "QuickBooks has no new rows.",
    );
    return { account, recoveredTransactions: recovered };
  });
}

function approvalProblem(tx: StoredTransaction): { code: ErrorCode; message: string } | null {
  if (tx.readiness !== "ready" && tx.readiness !== "client_replied") {
    return { code: "INVALID_STATE", message: `${tx.cleanMerchant} isn't ready to approve.` };
  }
  if (tx.proposedAction === "match" && !tx.selectedMatchId) {
    return { code: "MATCH_NOT_SELECTED", message: `Choose a match for ${tx.cleanMerchant}.` };
  }
  if (tx.proposedAction === "split") {
    if ((tx.savedTask && !tx.reportAttached) || tx.splitLines.length === 0) {
      return {
        code: "REPORT_REQUIRED",
        message: `${tx.cleanMerchant} needs its report or split lines first.`,
      };
    }
    const total = tx.splitLines.reduce((sum, line) => sum + toCents(line.amount), 0);
    if (total !== toCents(Math.abs(tx.amount))) {
      return {
        code: "SPLIT_UNBALANCED",
        message: `Lines total ${formatMoney(total / 100)}; the bank amount is ${formatMoney(tx.amount)}.`,
      };
    }
  }
  return null;
}

/** Highest priority first, for choosing the top-level code when rows fail differently. */
const APPROVAL_CODES: ErrorCode[] = [
  "INVALID_STATE",
  "MATCH_NOT_SELECTED",
  "REPORT_REQUIRED",
  "SPLIT_UNBALANCED",
];

function requireApprovable(rows: StoredTransaction[]) {
  const details = rows.flatMap((tx) => {
    const problem = approvalProblem(tx);
    return problem ? [{ ...problem, path: null, transactionId: tx.id }] : [];
  });
  if (details.length === 0) return;
  const code = APPROVAL_CODES.find((c) => details.some((d) => d.code === c)) ?? details[0].code;
  throw new ApiException(
    code,
    details.length === 1
      ? details[0].message
      : `${details.length} rows can't be approved yet. Nothing was posted.`,
    details,
  );
}

function post(state: DemoState, tx: StoredTransaction) {
  const match =
    tx.proposedAction === "match"
      ? tx.matchCandidates.find((c) => c.id === tx.selectedMatchId)
      : undefined;
  // A match links to an entry QuickBooks already has; only other actions create one.
  tx.qboEntryId =
    match?.qboRef ??
    `QBO-${tx.proposedAction === "split" ? "SPL" : "EXP"}-#${state.nextQboEntryNumber++}`;
  tx.suggestedForBulk = false;

  if (tx.faultTriggerOnApprove === "partial_match_fail") {
    tx.readiness = "partial_qbo_match_pending";
    tx.qboBankRowCleared = false;
    tx.qboCheckStatus = "match_failed";
    tx.qboSyncNote = match
      ? `${tx.qboEntryId} already exists, but the bank-feed match failed.`
      : `${tx.qboEntryId} created in QBO, bank-feed match failed.`;
    return "match_pending" as const;
  }
  markCleared(
    tx,
    match
      ? `Matched to ${match.qboRef} & moved to Categorized.`
      : "Created in QBO & moved bank row to Categorized.",
  );
  return "cleared" as const;
}

function markCleared(tx: StoredTransaction, note: string) {
  tx.readiness = "cleared_in_qbo";
  tx.qboBankRowCleared = true;
  tx.qboCheckStatus = "verified";
  tx.qboSyncNote = note;
}

export function approveTransactions(clientId: string, ids: string[]) {
  requireClient(clientId);
  return updateAfter(LATENCY_MS.approve, (state) => {
    const rows = ids.map((id) => {
      const tx = requireTransaction(state, id);
      if (tx.clientId !== clientId) {
        throw new ApiException("NOT_FOUND", `Transaction "${id}" was not found for this client.`);
      }
      return tx;
    });
    requireApprovable(rows);

    const results = rows.map((transaction) => ({
      transactionId: transaction.id,
      outcome: post(state, transaction),
      transaction,
    }));
    const pending = results.filter((r) => r.outcome === "match_pending");
    const clearedCount = results.length - pending.length;

    if (pending.length > 0) {
      const names = pending.map(
        (r) => `${r.transaction.cleanMerchant} ${r.transaction.qboEntryId}`,
      );
      addLog(
        state,
        clientId,
        "fault",
        `Partial QBO Result (${clearedCount} cleared, ${pending.length} match pending)`,
        `${clearedCount} row(s) moved to Categorized. Bank-feed match failed for ${names.join(", ")}.`,
      );
    } else {
      addLog(
        state,
        clientId,
        "qbo_api",
        `Synced ${clearedCount} row(s) to QuickBooks`,
        `Confirmed ${clearedCount} row(s) moved from For Review → Categorized.`,
      );
    }
    return { clearedCount, matchPendingCount: pending.length, results };
  });
}

export function finishMatch(id: string) {
  return updateAfter(LATENCY_MS.finishMatch, (state) => {
    const tx = requireTransaction(state, id);
    if (tx.readiness !== "partial_qbo_match_pending" || tx.qboCheckStatus !== "match_failed") {
      throw invalidState("This row has no failed match to finish.");
    }
    tx.faultTriggerOnApprove = null;
    markCleared(tx, `Matched existing ${tx.qboEntryId} to bank row (no duplicate created).`);
    addLog(
      state,
      tx.clientId,
      "qbo_api",
      `Recovery Match Completed (${tx.qboEntryId})`,
      "Linked bank-feed row to existing entry without creating a duplicate.",
    );
    return tx;
  });
}

export function recheckTransaction(id: string) {
  return updateAfter(LATENCY_MS.recheck, (state) => {
    const tx = requireTransaction(state, id);
    if (
      tx.readiness !== "partial_qbo_match_pending" ||
      tx.qboCheckStatus !== "unconfirmed_timeout"
    ) {
      throw invalidState("This row has no unconfirmed post to re-check.");
    }
    markCleared(tx, `QBO re-check confirmed ${tx.qboEntryId} cleared to Categorized.`);
    addLog(
      state,
      tx.clientId,
      "qbo_api",
      `QBO Clearance Verified (${tx.qboEntryId})`,
      `Confirmed ${tx.cleanMerchant} already moved to Categorized; avoided duplicate post.`,
    );
    return tx;
  });
}

export function undoTransaction(id: string) {
  return updateAfter(LATENCY_MS.undo, (state) => {
    const tx = requireTransaction(state, id);
    if (tx.readiness !== "cleared_in_qbo") {
      throw invalidState("Only a transaction that cleared in QuickBooks can be undone.");
    }
    const effect = tx.proposedAction === "match" ? "match_removed" : "entry_voided";
    addLog(
      state,
      tx.clientId,
      "qbo_api",
      `Confirmed QBO Undo (${tx.cleanMerchant})`,
      effect === "match_removed"
        ? `Bank row unmatched. ${tx.qboEntryId} was left unchanged.`
        : `Bank row unmatched and ${tx.qboEntryId} voided.`,
    );
    tx.readiness = "ready";
    tx.qboEntryId = null;
    tx.qboBankRowCleared = false;
    tx.qboCheckStatus = null;
    tx.qboSyncNote = null;
    return { transaction: tx, effect } as const;
  });
}

// ---- Demo ----

export function simulateClientReply(id: string) {
  return store.update((state) => {
    const tx = requireTransaction(state, id);
    if (tx.readiness !== "waiting_on_client") {
      throw invalidState("Ask the client a question before simulating a reply.");
    }
    deliverReply(state, tx, new Date().toISOString());
    return tx;
  });
}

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
