import {
  type Account,
  type ClientSummary,
  type Conversation,
  type QboChange,
  type SyncLog,
  toCents,
  type UndoBlock,
  type UpdateTransactionRequest,
} from "@/lib/bank-feed/contracts";
import {
  ErrorCode,
  Readiness,
  ActionType,
  ApprovalOutcome,
  Category,
  CorrectionStatus,
  LogActor,
  MessageSender,
  QboCheckStatus,
  QboEntryField,
  SyncStatus,
  UndoBlockReason,
  UndoEffect,
  UndoOutcome,
} from "@/lib/bank-feed/enums";
import { ApiException } from "../errors";
import {
  LATENCY_MS,
  PAYROLL_RATIO,
  payrollFileName,
  replyDelay,
  scriptedReply,
  TYPING_MS,
} from "./scripts";
import {
  type DemoState,
  missingRows,
  newQboEntry,
  type QboEntry,
  type StoredTransaction,
} from "./seed";
import { CLIENT_PROFILES } from "./seed-data";
import { InjectedFault } from "./seed-types";
import { store } from "./store";

// ---- Helpers ----

const formatMoney = (amount: number) =>
  `$${Math.abs(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function requireClient(clientId: string) {
  const client = CLIENT_PROFILES.find((c) => c.id === clientId);
  if (!client) throw new ApiException(ErrorCode.NotFound, `Client "${clientId}" was not found.`);
  return client;
}

function requireAccount(state: DemoState, clientId: string, accountId: string): Account {
  requireClient(clientId);
  const account = state.accounts.find((a) => a.clientId === clientId && a.id === accountId);
  if (!account) throw new ApiException(ErrorCode.NotFound, `Account "${accountId}" was not found.`);
  return account;
}

function requireTransaction(state: DemoState, id: string): StoredTransaction {
  const transaction = state.transactions.find((t) => t.id === id);
  if (!transaction)
    throw new ApiException(ErrorCode.NotFound, `Transaction "${id}" was not found.`);
  return transaction;
}

function invalidState(message: string) {
  return new ApiException(ErrorCode.InvalidState, message);
}

function requireEditable(transaction: StoredTransaction) {
  if (
    transaction.readiness === Readiness.Cleared ||
    transaction.readiness === Readiness.MatchPending
  ) {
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
      throw new ApiException(ErrorCode.DemoReset, "The demo was reset while this was running.");
    }
    return mutate(draft);
  });
}

// ---- Client replies ----

function deliverReply(state: DemoState, transaction: StoredTransaction, timestamp: string) {
  const client = requireClient(transaction.clientId);
  const { text, suggestion } = scriptedReply(transaction);
  const message = {
    id: crypto.randomUUID(),
    sender: "client" as const,
    senderName: client.contactName,
    timestamp,
    text,
  };
  const asked = transaction.pendingReply;
  transaction.pendingReply = null;
  transaction.clientMessages.push(message);
  transaction.unreadReplies += 1;
  state.inbox.push({
    clientId: client.id,
    clientName: client.name,
    transactionId: transaction.id,
    merchant: transaction.cleanMerchant,
    message,
  });
  addLog(
    state,
    client.id,
    LogActor.Accountant,
    `Client Replied (${client.name})`,
    `${client.contactName}: "${text}"`,
  );

  // The accountant may have moved the row on while the reply was coming. Keep their work.
  if (transaction.readiness !== Readiness.WaitingOnClient) return;
  transaction.readiness = Readiness.ClientReplied;
  if (!suggestion) return;
  if (!asked || asked.category === transaction.proposedCategory)
    transaction.proposedCategory = suggestion.category;
  if (!asked || asked.memo === transaction.memo) transaction.memo = suggestion.memo;
}

/** Reads the state, first delivering any reply whose time has come. */
async function readState() {
  const now = new Date().toISOString();
  const due = (state: DemoState) =>
    state.transactions
      .flatMap((transaction) =>
        transaction.pendingReply && transaction.pendingReply.dueAt <= now
          ? [{ transaction, at: transaction.pendingReply.dueAt }]
          : [],
      )
      .toSorted((a, b) => a.at.localeCompare(b.at));

  const state = await store.read();
  if (due(state).length === 0) return state;
  return store.update((draft) => {
    for (const { transaction, at } of due(draft)) deliverReply(draft, transaction, at);
    return draft;
  });
}

/**
 * Returns replies that arrived after the cursor. Without one, or with one from before a reset,
 * returns only a fresh cursor, so old messages never show up as new.
 */
export async function listIncomingMessages(after?: string) {
  const { seedId, inbox, transactions } = await readState();
  const [cursorSeed, position] = after?.split(":") ?? [];
  const seen =
    cursorSeed === seedId && /^\d+$/.test(position ?? "") ? Number(position) : inbox.length;
  const typingBy = new Date(Date.now() + TYPING_MS).toISOString();
  return {
    cursor: `${seedId}:${inbox.length}`,
    messages: inbox.slice(seen),
    typingTransactionIds: transactions.flatMap((transaction) =>
      transaction.pendingReply && transaction.pendingReply.dueAt <= typingBy
        ? [transaction.id]
        : [],
    ),
  };
}

function toConversation(transaction: StoredTransaction): Conversation {
  const client = requireClient(transaction.clientId);
  return {
    transactionId: transaction.id,
    clientId: client.id,
    clientName: client.name,
    contactName: client.contactName,
    merchant: transaction.cleanMerchant,
    amount: transaction.amount,
    date: transaction.date,
    readiness: transaction.readiness,
    proposedAction: transaction.proposedAction,
    proposedCategory: transaction.proposedCategory,
    messages: transaction.clientMessages,
    unreadCount: transaction.unreadReplies,
  };
}

export async function listConversations() {
  const latest = (c: Conversation) => c.messages.at(-1)?.timestamp ?? "";
  return (await readState()).transactions
    .filter((transaction) => transaction.clientMessages.length > 0)
    .map(toConversation)
    .toSorted((a, b) => latest(b).localeCompare(latest(a)));
}

export function markConversationRead(id: string) {
  return store.update((state) => {
    const transaction = requireTransaction(state, id);
    transaction.unreadReplies = 0;
    return toConversation(transaction);
  });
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

// ---- Review ----

/** Works out readiness after an edit. Confidence is deliberately not an input. */
function readinessAfterEdit(
  transaction: StoredTransaction,
  patch: UpdateTransactionRequest,
): Readiness {
  // A row in a client conversation stays there; approval checks its match and split itself.
  if (
    transaction.readiness === Readiness.WaitingOnClient ||
    transaction.readiness === Readiness.ClientReplied
  ) {
    return transaction.readiness;
  }
  if (transaction.proposedAction === ActionType.Match)
    return transaction.selectedMatchId ? Readiness.Ready : Readiness.NeedsChoice;

  if (transaction.proposedAction === ActionType.Split) {
    if (transaction.savedTask && !transaction.reportAttached) return Readiness.MissingDocument;
    if (transaction.readiness !== Readiness.MissingDocument) return Readiness.Ready;
    const explained = transaction.splitLines.every(
      (line) => line.category !== Category.Uncategorized,
    );
    return explained ? Readiness.Ready : Readiness.MissingDocument;
  }

  const uncategorized = transaction.proposedCategory === Category.Uncategorized;
  if (transaction.readiness === Readiness.NeedsChoice)
    return uncategorized ? Readiness.MissingDocument : Readiness.Ready;
  // Only choosing a category supplies the missing information; editing a memo does not.
  if (
    transaction.readiness === Readiness.MissingDocument &&
    patch.proposedCategory &&
    !uncategorized
  ) {
    return Readiness.Ready;
  }
  return transaction.readiness;
}

export function updateTransaction(id: string, patch: UpdateTransactionRequest) {
  return store.update((state) => {
    const transaction = requireTransaction(state, id);
    requireEditable(transaction);

    const { splitLines, selectedMatchId } = patch;
    if (selectedMatchId && !transaction.matchCandidates.some((c) => c.id === selectedMatchId)) {
      throw new ApiException(
        ErrorCode.InvalidRequest,
        "That match isn't one of this row's candidates.",
      );
    }

    transaction.proposedAction = patch.proposedAction ?? transaction.proposedAction;
    transaction.proposedCategory = patch.proposedCategory ?? transaction.proposedCategory;
    transaction.vendorName = patch.vendorName ?? transaction.vendorName;
    transaction.memo = patch.memo ?? transaction.memo;
    transaction.rememberRule = patch.rememberRule ?? transaction.rememberRule;
    if (selectedMatchId !== undefined) transaction.selectedMatchId = selectedMatchId;
    if (splitLines) {
      transaction.splitLines = splitLines.map((line) => ({
        ...line,
        id: line.id ?? crypto.randomUUID(),
      }));
    } else if (
      patch.proposedAction === ActionType.Split &&
      transaction.splitLines.length === 0 &&
      (!transaction.savedTask || transaction.reportAttached)
    ) {
      transaction.splitLines = [
        {
          id: crypto.randomUUID(),
          category: transaction.proposedCategory,
          memo: transaction.memo,
          amount: Math.abs(transaction.amount),
        },
      ];
    }

    const onlyRememberRule = Object.entries(patch).every(
      ([key, value]) => key === "rememberRule" || value === undefined,
    );
    if (!onlyRememberRule) transaction.userEdited = true;
    transaction.readiness = readinessAfterEdit(transaction, patch);
    return transaction;
  });
}

export function askClient(id: string, text: string) {
  return store.update((state) => {
    const transaction = requireTransaction(state, id);
    requireEditable(transaction);
    const now = new Date();
    const timestamp = now.toISOString();
    transaction.clientMessages.push({
      id: crypto.randomUUID(),
      sender: MessageSender.Accountant,
      senderName: "You (Accountant)",
      timestamp,
      text,
    });
    transaction.askedAt = timestamp;
    transaction.unreadReplies = 0;
    transaction.pendingReply = {
      dueAt: new Date(now.getTime() + replyDelay()).toISOString(),
      category: transaction.proposedCategory,
      memo: transaction.memo,
    };
    transaction.readiness = Readiness.WaitingOnClient;
    transaction.suggestedForBulk = false;
    addLog(
      state,
      transaction.clientId,
      LogActor.Accountant,
      `Client Question Sent (${transaction.cleanMerchant})`,
      "Parked in Waiting on Client so other transactions stay unblocked.",
    );
    return transaction;
  });
}

export function attachPayrollReport(id: string) {
  return store.update((state) => {
    const transaction = requireTransaction(state, id);
    requireEditable(transaction);
    if (!transaction.savedTask || transaction.proposedAction !== ActionType.Split) {
      throw invalidState("This row isn't a split with a saved payroll task.");
    }
    const total = toCents(Math.abs(transaction.amount));
    const wages = Math.round(total * PAYROLL_RATIO.wages);
    const taxes = Math.round(total * PAYROLL_RATIO.taxes);
    transaction.splitLines = [
      {
        id: `${id}-wages`,
        category: Category.PayrollWages,
        memo: "Gross employee wages",
        amount: wages / 100,
      },
      {
        id: `${id}-taxes`,
        category: Category.PayrollTaxes,
        memo: "FICA / FUTA / SUTA",
        amount: taxes / 100,
      },
      {
        id: `${id}-benefits`,
        category: Category.PayrollBenefits,
        memo: "401(k) match & health",
        amount: (total - wages - taxes) / 100,
      },
    ];
    transaction.reportAttached = true;
    transaction.reportFileName = payrollFileName(transaction.cleanMerchant);
    transaction.userEdited = true;
    transaction.readiness = Readiness.Ready;
    addLog(
      state,
      transaction.clientId,
      LogActor.AqqrueSync,
      `Saved Task Ran: ${transaction.savedTask.name}`,
      `Parsed ${transaction.reportFileName} into 3 balanced lines totalling ${formatMoney(transaction.amount)}.`,
    );
    return transaction;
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
      account.syncStatus = recovered.length > 0 ? SyncStatus.Synced : SyncStatus.NoNewRows;
      account.faultReason = null;
    }

    const counts = `${account.aqqruePulledCount}/${account.qboForReviewCount} rows`;
    addLog(
      state,
      clientId,
      LogActor.AqqrueSync,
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

function approvalProblem(
  transaction: StoredTransaction,
): { code: ErrorCode; message: string } | null {
  if (
    transaction.readiness !== Readiness.Ready &&
    transaction.readiness !== Readiness.ClientReplied
  ) {
    return {
      code: ErrorCode.InvalidState,
      message: `${transaction.cleanMerchant} isn't ready to approve.`,
    };
  }
  if (transaction.proposedAction === ActionType.Match && !transaction.selectedMatchId) {
    return {
      code: ErrorCode.MatchNotSelected,
      message: `Choose a match for ${transaction.cleanMerchant}.`,
    };
  }
  if (transaction.proposedAction === ActionType.Split) {
    if (
      (transaction.savedTask && !transaction.reportAttached) ||
      transaction.splitLines.length === 0
    ) {
      return {
        code: ErrorCode.ReportRequired,
        message: `${transaction.cleanMerchant} needs its report or split lines first.`,
      };
    }
    const total = transaction.splitLines.reduce((sum, line) => sum + toCents(line.amount), 0);
    if (total !== toCents(Math.abs(transaction.amount))) {
      return {
        code: ErrorCode.SplitUnbalanced,
        message: `Lines total ${formatMoney(total / 100)}; the bank amount is ${formatMoney(transaction.amount)}.`,
      };
    }
  }
  return null;
}

/** Highest priority first, for choosing the top-level code when rows fail differently. */
const APPROVAL_CODES: ErrorCode[] = [
  ErrorCode.InvalidState,
  ErrorCode.MatchNotSelected,
  ErrorCode.ReportRequired,
  ErrorCode.SplitUnbalanced,
];

function requireApprovable(rows: StoredTransaction[]) {
  const details = rows.flatMap((transaction) => {
    const problem = approvalProblem(transaction);
    return problem ? [{ ...problem, path: null, transactionId: transaction.id }] : [];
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

function post(state: DemoState, transaction: StoredTransaction) {
  const match =
    transaction.proposedAction === ActionType.Match
      ? transaction.matchCandidates.find((c) => c.id === transaction.selectedMatchId)
      : undefined;
  // A match links to an entry QuickBooks already has; only other actions create one.
  transaction.qboEntryId =
    match?.qboRef ??
    `QBO-${transaction.proposedAction === ActionType.Split ? "SPL" : "EXP"}-#${state.nextQboEntryNumber++}`;
  transaction.qboEntry = newQboEntry(transaction, new Date().toISOString());
  transaction.postedSyncToken = transaction.qboEntry.syncToken;
  transaction.suggestedForBulk = false;
  transaction.unreadReplies = 0;

  if (transaction.faultTriggerOnApprove === InjectedFault.PartialMatchFail) {
    transaction.readiness = Readiness.MatchPending;
    transaction.qboBankRowCleared = false;
    transaction.qboCheckStatus = QboCheckStatus.MatchFailed;
    transaction.qboSyncNote = match
      ? `${transaction.qboEntryId} already exists, but the bank-feed match failed.`
      : `${transaction.qboEntryId} created in QBO, bank-feed match failed.`;
    return "match_pending" as const;
  }
  markCleared(
    transaction,
    match
      ? `Matched to ${match.qboRef} & moved to Categorized.`
      : "Created in QBO & moved bank row to Categorized.",
  );
  return "cleared" as const;
}

function markCleared(transaction: StoredTransaction, note: string) {
  transaction.readiness = Readiness.Cleared;
  transaction.qboBankRowCleared = true;
  transaction.qboCheckStatus = QboCheckStatus.Verified;
  transaction.qboSyncNote = note;
}

export function approveTransactions(clientId: string, ids: string[]) {
  requireClient(clientId);
  return updateAfter(LATENCY_MS.approve, (state) => {
    const rows = ids.map((id) => {
      const transaction = requireTransaction(state, id);
      if (transaction.clientId !== clientId) {
        throw new ApiException(
          ErrorCode.NotFound,
          `Transaction "${id}" was not found for this client.`,
        );
      }
      return transaction;
    });
    requireApprovable(rows);

    const results = rows.map((transaction) => ({
      transactionId: transaction.id,
      outcome: post(state, transaction),
      transaction,
    }));
    const pending = results.filter((r) => r.outcome === ApprovalOutcome.MatchPending);
    const clearedCount = results.length - pending.length;

    if (pending.length > 0) {
      const names = pending.map(
        (r) => `${r.transaction.cleanMerchant} ${r.transaction.qboEntryId}`,
      );
      addLog(
        state,
        clientId,
        LogActor.Fault,
        `Partial QBO Result (${clearedCount} cleared, ${pending.length} match pending)`,
        `${clearedCount} row(s) moved to Categorized. Bank-feed match failed for ${names.join(", ")}.`,
      );
    } else {
      addLog(
        state,
        clientId,
        LogActor.QboApi,
        `Synced ${clearedCount} row(s) to QuickBooks`,
        `Confirmed ${clearedCount} row(s) moved from For Review → Categorized.`,
      );
    }
    return { clearedCount, matchPendingCount: pending.length, results };
  });
}

export function finishMatch(id: string) {
  return updateAfter(LATENCY_MS.finishMatch, (state) => {
    const transaction = requireTransaction(state, id);
    if (
      transaction.readiness !== Readiness.MatchPending ||
      transaction.qboCheckStatus !== QboCheckStatus.MatchFailed
    ) {
      throw invalidState("This row has no failed match to finish.");
    }
    transaction.faultTriggerOnApprove = null;
    markCleared(
      transaction,
      `Matched existing ${transaction.qboEntryId} to bank row (no duplicate created).`,
    );
    addLog(
      state,
      transaction.clientId,
      LogActor.QboApi,
      `Recovery Match Completed (${transaction.qboEntryId})`,
      "Linked bank-feed row to existing entry without creating a duplicate.",
    );
    return transaction;
  });
}

export function recheckTransaction(id: string) {
  return updateAfter(LATENCY_MS.recheck, (state) => {
    const transaction = requireTransaction(state, id);
    if (
      transaction.readiness !== Readiness.MatchPending ||
      transaction.qboCheckStatus !== QboCheckStatus.UnconfirmedTimeout
    ) {
      throw invalidState("This row has no unconfirmed post to re-check.");
    }
    markCleared(
      transaction,
      `QBO re-check confirmed ${transaction.qboEntryId} cleared to Categorized.`,
    );
    addLog(
      state,
      transaction.clientId,
      LogActor.QboApi,
      `QBO Clearance Verified (${transaction.qboEntryId})`,
      `Confirmed ${transaction.cleanMerchant} already moved to Categorized; avoided duplicate post.`,
    );
    return transaction;
  });
}

/** What differs between the entry Aqqrue posted and the one QuickBooks has now. */
function changesInQbo(transaction: StoredTransaction, entry: QboEntry): QboChange[] {
  const describe = (lines: StoredTransaction["splitLines"]) =>
    lines.map((l) => `${l.category} ${formatMoney(l.amount)}`).join(", ");
  const isSplit = transaction.proposedAction === ActionType.Split;
  const pairs: QboChange[] = [
    { field: QboEntryField.Vendor, posted: transaction.vendorName, current: entry.vendor },
    ...(isSplit
      ? []
      : [
          {
            field: "category" as const,
            posted: transaction.proposedCategory,
            current: entry.category,
          },
        ]),
    { field: QboEntryField.Memo, posted: transaction.memo, current: entry.memo },
    ...(isSplit
      ? [
          {
            field: "split_lines" as const,
            posted: describe(transaction.splitLines),
            current: describe(entry.splitLines),
          },
        ]
      : []),
  ];
  return pairs.filter((pair) => pair.posted !== pair.current);
}

/** Why QuickBooks' current state rules an undo out, or null. A lock outranks an edit. */
function findUndoBlock(transaction: StoredTransaction): UndoBlock | null {
  if (
    transaction.correction?.status === CorrectionStatus.Posted &&
    transaction.correction.qboEntryId
  ) {
    return { reason: UndoBlockReason.Corrected, entryId: transaction.correction.qboEntryId };
  }
  const entry = transaction.qboEntry;
  if (entry?.reconciledThrough) {
    return { reason: UndoBlockReason.Reconciled, statementEndDate: entry.reconciledThrough };
  }
  const { closedThrough } = requireClient(transaction.clientId);
  if (closedThrough && transaction.date <= closedThrough)
    return { reason: UndoBlockReason.PeriodClosed, closedThrough };

  // Undoing a match leaves the entry alone, so edits to it don't matter.
  if (
    entry &&
    transaction.proposedAction !== ActionType.Match &&
    entry.syncToken !== transaction.postedSyncToken
  ) {
    return {
      reason: UndoBlockReason.EditedInQbo,
      syncToken: entry.syncToken,
      editedBy: entry.editedBy,
      editedAt: entry.editedAt,
      changes: changesInQbo(transaction, entry),
    };
  }
  return null;
}

function describeBlock(block: UndoBlock) {
  switch (block.reason) {
    case UndoBlockReason.Reconciled:
      return `Reconciled on the statement ending ${block.statementEndDate}.`;
    case UndoBlockReason.PeriodClosed:
      return `Books are closed through ${block.closedThrough}.`;
    case UndoBlockReason.Corrected:
      return `Already corrected by ${block.entryId}.`;
    case UndoBlockReason.EditedInQbo:
      return `${block.editedBy} edited the entry after Aqqrue posted it.`;
  }
}

function requireCleared(state: DemoState, id: string) {
  const transaction = requireTransaction(state, id);
  if (transaction.readiness !== Readiness.Cleared) {
    throw invalidState("This transaction hasn't cleared in QuickBooks.");
  }
  return transaction;
}

/**
 * Re-reads the QuickBooks entry, then undoes it or stores why not. `overwriteSyncToken` allows
 * discarding the edits in that version, never a lock and never edits made since.
 */
export function undoTransaction(id: string, overwriteSyncToken?: string) {
  return updateAfter(LATENCY_MS.undo, (state) => {
    const transaction = requireCleared(state, id);
    const block = findUndoBlock(transaction);
    const overwrite =
      block?.reason === UndoBlockReason.EditedInQbo && block.syncToken === overwriteSyncToken;
    if (block && !overwrite) {
      transaction.undoBlock = block;
      addLog(
        state,
        transaction.clientId,
        LogActor.QboApi,
        `Undo Stopped (${transaction.cleanMerchant})`,
        `${describeBlock(block)} Nothing was changed in QuickBooks.`,
      );
      const outcome = block.reason === UndoBlockReason.EditedInQbo ? block.reason : "blocked";
      return { outcome, effect: null, transaction: transaction } as const;
    }

    const effect =
      transaction.proposedAction === ActionType.Match ? "match_removed" : "entry_voided";
    addLog(
      state,
      transaction.clientId,
      LogActor.QboApi,
      `Confirmed QBO Undo (${transaction.cleanMerchant})`,
      effect === UndoEffect.MatchRemoved
        ? `Bank row unmatched. ${transaction.qboEntryId} was left unchanged.`
        : `Bank row unmatched and ${transaction.qboEntryId} voided${
            overwrite ? `, including edits by ${block.editedBy}` : ""
          }.`,
    );
    transaction.readiness = Readiness.Ready;
    transaction.qboEntryId = null;
    transaction.qboBankRowCleared = false;
    transaction.qboCheckStatus = null;
    transaction.qboSyncNote = null;
    transaction.qboEntry = null;
    transaction.postedSyncToken = null;
    transaction.undoBlock = null;
    transaction.correction = null;
    return { outcome: UndoOutcome.Undone, effect, transaction: transaction } as const;
  });
}

export function acceptQboVersion(id: string, syncToken: string) {
  return updateAfter(LATENCY_MS.recheck, (state) => {
    const transaction = requireCleared(state, id);
    const entry = transaction.qboEntry;
    if (!entry || transaction.undoBlock?.reason !== UndoBlockReason.EditedInQbo) {
      throw invalidState("There are no QuickBooks edits to accept.");
    }
    if (entry.syncToken !== syncToken) {
      transaction.undoBlock = findUndoBlock(transaction);
      return { accepted: false, transaction: transaction };
    }
    transaction.vendorName = entry.vendor;
    transaction.proposedCategory = entry.category;
    transaction.memo = entry.memo;
    transaction.splitLines = structuredClone(entry.splitLines);
    transaction.postedSyncToken = entry.syncToken;
    transaction.undoBlock = null;
    transaction.qboSyncNote = `Updated to match edits by ${entry.editedBy} in QuickBooks.`;
    addLog(
      state,
      transaction.clientId,
      LogActor.Accountant,
      `Kept QuickBooks Version (${transaction.cleanMerchant})`,
      `Copied edits by ${entry.editedBy} to Aqqrue. ${transaction.qboEntryId} stays cleared.`,
    );
    return { accepted: true, transaction: transaction };
  });
}

// ---- Corrections ----

/** YYYY-MM-DD in the server's time zone, not UTC, so a late-night entry isn't dated a day off. */
const today = () => new Date().toLocaleDateString("en-CA");

/**
 * The bank money really moved, so a correction only moves the amount between categories. It never
 * touches the bank account or the locked entry.
 */
export function saveCorrection(
  id: string,
  { toCategory, memo }: { toCategory: Category; memo: string },
) {
  return store.update((state) => {
    const transaction = requireCleared(state, id);
    const block = findUndoBlock(transaction);
    if (
      block?.reason !== UndoBlockReason.Reconciled &&
      block?.reason !== UndoBlockReason.PeriodClosed
    ) {
      throw invalidState("Only a transaction locked in QuickBooks needs a correction.");
    }
    if (transaction.proposedAction !== ActionType.Categorize || !transaction.qboEntry) {
      throw invalidState("Correct splits and matched entries in QuickBooks.");
    }
    if (toCategory === transaction.qboEntry.category) {
      throw new ApiException(ErrorCode.InvalidRequest, `It is already under ${toCategory}.`);
    }
    transaction.undoBlock = block;
    transaction.correction = {
      status: CorrectionStatus.Draft,
      date: today(),
      fromCategory: transaction.qboEntry.category,
      toCategory,
      memo,
      amount: Math.abs(transaction.amount),
      qboEntryId: null,
    };
    return transaction;
  });
}

function requireDraft(state: DemoState, id: string) {
  const transaction = requireTransaction(state, id);
  if (transaction.correction?.status !== CorrectionStatus.Draft)
    throw invalidState("There is no draft correction.");
  return { transaction, draft: transaction.correction };
}

export function discardCorrection(id: string) {
  return store.update((state) => {
    const { transaction } = requireDraft(state, id);
    transaction.correction = null;
    return transaction;
  });
}

export function approveCorrection(id: string) {
  return updateAfter(LATENCY_MS.approve, (state) => {
    const { transaction, draft } = requireDraft(state, id);
    if (transaction.qboEntry?.category !== draft.fromCategory) {
      throw invalidState(
        "The entry's category changed in QuickBooks. Discard this draft and redo it.",
      );
    }
    const entryId = `QBO-JE-#${state.nextQboEntryNumber++}`;
    transaction.correction = {
      ...draft,
      status: CorrectionStatus.Posted,
      date: today(),
      qboEntryId: entryId,
    };
    transaction.undoBlock = { reason: UndoBlockReason.Corrected, entryId };
    addLog(
      state,
      transaction.clientId,
      LogActor.QboApi,
      `Correction Posted (${entryId})`,
      `Moved ${formatMoney(draft.amount)} from ${draft.fromCategory} to ${draft.toCategory} for ${transaction.cleanMerchant}. ${transaction.qboEntryId} was left unchanged.`,
    );
    return transaction;
  });
}

// ---- Demo ----

export function simulateClientReply(id: string) {
  return store.update((state) => {
    const transaction = requireTransaction(state, id);
    if (transaction.readiness !== Readiness.WaitingOnClient) {
      throw invalidState("Ask the client a question before simulating a reply.");
    }
    deliverReply(state, transaction, new Date().toISOString());
    return transaction;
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
