/*
 * Runs the acceptance checks from .docs/API_LLD.md through the generated client, against a
 * production server it starts itself with a temporary state file. Run with `yarn test:api`.
 */
import assert from "node:assert/strict";
import { type ChildProcess, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { isApiFailure } from "@/lib/api";
import { client } from "@/lib/api/generated/client.gen";
import * as api from "@/lib/api/generated/sdk.gen";
import type { ErrorCode } from "@/lib/bank-feed/contracts";
import {
  DEFAULT_PLACE,
  LAST_PLACE_COOKIE,
  parsePlace,
  type Place,
  placeToSearch,
} from "@/lib/bank-feed/place";

const PORT = Number(process.env.API_TEST_PORT ?? 3199);
const BASE = `http://localhost:${PORT}`;
const folder = mkdtempSync(path.join(tmpdir(), "bank-feed-"));
const stateFile = path.join(folder, "state.json");
let server: ChildProcess;

client.setConfig({ baseUrl: BASE });
client.interceptors.response.use(async (response) => {
  const text = await response.clone().text();
  assert.ok(
    !/faultTriggerOnApprove|pendingReply|unreadReplies|"qboEntry"|postedSyncToken/.test(text),
    "demo scripting reached the client",
  );
  const envelope = JSON.parse(text);
  assert.deepEqual(Object.keys(envelope).toSorted(), ["data", "error", "requestId", "success"]);
  assert.equal(envelope.success, response.ok);
  assert.equal(envelope.requestId, response.headers.get("X-Request-Id"));
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  return response;
});

async function start() {
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", `${PORT}`], {
    env: { ...process.env, BANK_FEED_STATE_FILE: stateFile },
    stdio: "ignore",
  });
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null) throw new Error(`The server exited. Is port ${PORT} in use?`);
    const up = await fetch(`${BASE}/api/clients`).then(
      () => true,
      () => false,
    );
    if (up) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("The server did not start");
}

async function stop() {
  const exited = new Promise((resolve) => server.once("exit", resolve));
  server.kill();
  await exited;
}

const tx = (transactionId: string) => ({ path: { transactionId } });
const acme = { path: { clientId: "acme" } };
const visa = { path: { clientId: "acme", accountId: "visa" } };
const approve = (...transactionIds: string[]) =>
  api.approveTransactions({ ...acme, body: { transactionIds } });

const undo = (transactionId: string, overwriteSyncToken?: string) =>
  api.undoTransaction({ ...tx(transactionId), body: { overwriteSyncToken } });

/** Changes an entry the way someone working directly in QuickBooks would. */
function editInQuickBooks(transactionId: string, change: object) {
  const state = JSON.parse(readFileSync(stateFile, "utf8"));
  Object.assign(
    state.transactions.find((t: { id: string }) => t.id === transactionId).qboEntry,
    change,
  );
  writeFileSync(stateFile, JSON.stringify(state));
}

async function fails(call: Promise<unknown>, code: ErrorCode) {
  const failure = await call.then(
    () => assert.fail(`expected ${code}, but the call succeeded`),
    (error: unknown) => error,
  );
  assert.ok(isApiFailure(failure), String(failure));
  assert.equal(failure.error.code, code);
  return failure;
}

before(start);
after(async () => {
  await stop();
  rmSync(folder, { recursive: true });
});
beforeEach(() => api.resetDemo());

test("clients report live counts", async () => {
  const { data: clients } = (await api.listClients()).data;
  assert.equal(clients.length, 12);
  const { stats, nextReplyTransactionId } = clients.find((c) => c.id === "kestrel")!;
  assert.equal(stats.unreadReplyCount, 1);
  assert.equal(nextReplyTransactionId, "ks-roasters-replied");
});

test("pull recovers only missing rows and keeps edits", async () => {
  const before = (await api.listAccounts(acme)).data.data.find((a) => a.id === "visa")!;
  assert.deepEqual(
    [before.aqqruePulledCount, before.qboForReviewCount, before.syncStatus],
    [40, 42, "incomplete_pull"],
  );
  await api.updateTransaction({ ...tx("tx-figma-120"), body: { memo: "Edited" } });

  const first = (await api.pullAccount(visa)).data.data;
  assert.deepEqual(
    first.recoveredTransactions.map((t) => t.id),
    ["tx-linear-96", "tx-openai-200"],
  );
  assert.deepEqual([first.account.aqqruePulledCount, first.account.syncStatus], [42, "synced"]);
  assert.equal((await api.getTransaction(tx("tx-figma-120"))).data.data.memo, "Edited");

  const second = (await api.pullAccount(visa)).data.data;
  assert.equal(second.recoveredTransactions.length, 0);
  assert.equal(second.account.syncStatus, "no_new_rows");
});

test("a match links to the existing entry, and undo leaves that entry alone", async () => {
  await fails(approve("tx-vendor-2400"), "INVALID_STATE");
  const picked = await api.updateTransaction({
    ...tx("tx-vendor-2400"),
    body: { selectedMatchId: "cand-104" },
  });
  assert.equal(picked.data.data.readiness, "ready");
  const { results } = (await approve("tx-vendor-2400")).data.data;
  assert.equal(results[0].transaction.qboEntryId, "Bill Payment #104");
  const undone = (await undo("tx-vendor-2400")).data.data;
  assert.deepEqual([undone.outcome, undone.effect], ["undone", "match_removed"]);
  assert.deepEqual([undone.transaction.readiness, undone.transaction.qboEntryId], ["ready", null]);
});

test("a client question parks the row until the reply arrives", async () => {
  const amazon = tx("tx-amazon-86");
  await fails(api.simulateClientReply(amazon), "INVALID_STATE");
  const memoOnly = await api.updateTransaction({ ...amazon, body: { memo: "Still unknown" } });
  assert.equal(memoOnly.data.data.readiness, "missing_document");

  const asked = await api.askClient({ ...amazon, body: { text: "  What was this for? " } });
  assert.equal(asked.response.status, 201);
  assert.equal(asked.data.data.readiness, "waiting_on_client");
  assert.equal(asked.data.data.clientMessages[0].text, "What was this for?");

  const replied = (await api.simulateClientReply(amazon)).data.data;
  assert.deepEqual(
    [replied.readiness, replied.proposedCategory],
    ["client_replied", "Office Supplies"],
  );
  assert.equal((await approve("tx-amazon-86")).data.data.clearedCount, 1);
});

async function pollUntilMessage(after: string) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const { data } = (await api.listIncomingMessages({ query: { after } })).data;
    if (data.messages.length > 0) return data;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return assert.fail("no reply arrived");
}

test("a reply arrives by itself, once per cursor, and keeps edits made meanwhile", async () => {
  const start = (await api.listIncomingMessages()).data.data;
  assert.deepEqual(start.messages, []);
  const row = tx("tx-amazon-86");
  await api.askClient({ ...row, body: { text: "What was this for?" } });
  await api.updateTransaction({ ...row, body: { memo: "My own note" } });

  const arrived = await pollUntilMessage(start.cursor);
  assert.deepEqual(
    arrived.messages.map((m) => [m.clientId, m.transactionId, m.message.sender]),
    [["acme", "tx-amazon-86", "client"]],
  );
  const again = (await api.listIncomingMessages({ query: { after: arrived.cursor } })).data.data;
  assert.deepEqual(again.messages, []);

  const { data } = (await api.getTransaction(row)).data;
  assert.deepEqual(
    [data.readiness, data.proposedCategory, data.memo],
    ["client_replied", "Office Supplies", "My own note"],
  );

  await api.resetDemo();
  const stale = (await api.listIncomingMessages({ query: { after: start.cursor } })).data.data;
  assert.deepEqual(stale.messages, [], "a cursor from before a reset must not replay anything");
});

test("a nudge on a row that is already waiting gets a reply", async () => {
  const { cursor } = (await api.listIncomingMessages()).data.data;
  await api.askClient({ ...tx("ks-venmo-410"), body: { text: "Any update?" } });
  const { messages } = await pollUntilMessage(cursor);
  assert.equal(messages[0].clientId, "kestrel");
  assert.match(messages[0].message.text, /catering/);
});

test("conversations span clients and track what is unread", async () => {
  const find = async (id: string) =>
    (await api.listConversations()).data.data.find((c) => c.transactionId === id);

  const seeded = (await api.listConversations()).data.data;
  assert.ok(new Set(seeded.map((c) => c.clientId)).size > 1);
  const times = seeded.map((c) => c.messages.at(-1)!.timestamp);
  assert.deepEqual(times, times.toSorted().toReversed(), "latest message first");
  assert.equal((await find("ks-roasters-replied"))?.unreadCount, 1);
  assert.equal(await find("tx-amazon-86"), undefined);

  const { cursor } = (await api.listIncomingMessages()).data.data;
  await api.askClient({ ...tx("tx-amazon-86"), body: { text: "What was this for?" } });
  assert.equal((await find("tx-amazon-86"))?.unreadCount, 0);

  let sawTyping = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    const { data } = (await api.listIncomingMessages({ query: { after: cursor } })).data;
    if (data.messages.length > 0) {
      assert.deepEqual(data.typingTransactionIds, [], "typing must stop when the reply lands");
      break;
    }
    sawTyping ||= data.typingTransactionIds.includes("tx-amazon-86");
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  assert.ok(sawTyping, "the client never showed as typing");
  assert.equal((await find("tx-amazon-86"))?.unreadCount, 1);

  const read = (await api.markConversationRead(tx("tx-amazon-86"))).data.data;
  assert.deepEqual([read.unreadCount, read.messages.length], [0, 2]);
  assert.equal((await find("tx-amazon-86"))?.unreadCount, 0);
});

test("ten approvals: nine clear, one is finished without a second entry", async () => {
  const ready = (await api.listTransactions({ ...acme, query: { readiness: ["ready"] } })).data
    .data;
  const nine = ready.filter((t) => t.id !== "tx-datadog-320").slice(0, 9);
  const result = (await approve(...nine.map((t) => t.id), "tx-datadog-320")).data.data;
  assert.deepEqual([result.clearedCount, result.matchPendingCount], [9, 1]);

  const entries = result.results.map((r) => r.transaction.qboEntryId);
  assert.equal(new Set(entries).size, 10, "entry ids must be unique");
  const pending = result.results.find((r) => r.outcome === "match_pending")!.transaction;
  await fails(approve("tx-datadog-320"), "INVALID_STATE");
  await fails(api.recheckTransaction(tx("tx-datadog-320")), "INVALID_STATE");

  const finished = (await api.finishMatch(tx("tx-datadog-320"))).data.data;
  assert.equal(finished.readiness, "cleared_in_qbo");
  assert.equal(finished.qboEntryId, pending.qboEntryId);

  const undone = (await undo("tx-datadog-320")).data.data;
  assert.deepEqual([undone.outcome, undone.effect], ["undone", "entry_voided"]);
  assert.equal((await approve("tx-datadog-320")).data.data.clearedCount, 1);
});

test("re-check confirms an earlier post with the same entry", async () => {
  const row = tx("tx-snowflake-1840");
  await fails(api.finishMatch(row), "INVALID_STATE");
  const { data } = (await api.recheckTransaction(row)).data;
  assert.deepEqual([data.readiness, data.qboEntryId], ["cleared_in_qbo", "QBO-EXP-#8845"]);
});

test("undo stops on a reconciled or closed entry and changes nothing", async () => {
  for (const [id, block] of [
    ["tx-staples-94", { reason: "reconciled", statementEndDate: "2026-12-05" }],
    ["tx-adobe-240", { reason: "period_closed", closedThrough: "2026-10-31" }],
  ] as const) {
    const before = (await api.getTransaction(tx(id))).data.data;
    const result = (await undo(id, "0")).data.data;
    assert.deepEqual([result.outcome, result.effect], ["blocked", null]);
    assert.deepEqual(result.transaction, { ...before, undoBlock: block });
    assert.deepEqual((await api.getTransaction(tx(id))).data.data.undoBlock, block);
  }
});

test("undo shows edits made in QuickBooks and only discards the version seen", async () => {
  const id = "tx-zoom-160";
  const first = (await undo(id)).data.data;
  assert.equal(first.outcome, "edited_in_qbo");
  const block = first.transaction.undoBlock;
  assert.ok(block?.reason === "edited_in_qbo");
  assert.deepEqual(
    block.changes.map((c) => c.field),
    ["category", "memo"],
  );
  assert.deepEqual(
    [block.changes[0].posted, block.changes[0].current],
    ["Telecom & Internet", "Software Expense"],
  );

  editInQuickBooks(id, { syncToken: "2", vendor: "Zoom Communications" });
  const stale = (await undo(id, block.syncToken)).data.data;
  assert.equal(stale.outcome, "edited_in_qbo");
  const fresh = stale.transaction.undoBlock;
  assert.ok(fresh?.reason === "edited_in_qbo");
  assert.deepEqual([fresh.syncToken, fresh.changes.length], ["2", 3]);

  // A lock outranks the edit, so it can't be forced.
  editInQuickBooks(id, { reconciledThrough: "2026-12-05" });
  assert.equal((await undo(id, "2")).data.data.outcome, "blocked");
  editInQuickBooks(id, { reconciledThrough: null });

  const forced = (await undo(id, "2")).data.data;
  assert.deepEqual([forced.outcome, forced.effect], ["undone", "entry_voided"]);
  assert.deepEqual([forced.transaction.readiness, forced.transaction.undoBlock], ["ready", null]);
});

test("accepting the QuickBooks version copies it and allows a later undo", async () => {
  const id = "tx-zoom-160";
  await fails(api.acceptQboVersion({ ...tx(id), body: { syncToken: "1" } }), "INVALID_STATE");
  await undo(id);
  const stale = await api.acceptQboVersion({ ...tx(id), body: { syncToken: "0" } });
  assert.equal(stale.data.data.accepted, false);
  const { accepted, transaction } = (
    await api.acceptQboVersion({ ...tx(id), body: { syncToken: "1" } })
  ).data.data;
  assert.ok(accepted);
  assert.deepEqual(
    [transaction.readiness, transaction.proposedCategory, transaction.undoBlock],
    ["cleared_in_qbo", "Software Expense", null],
  );
  assert.equal((await undo(id)).data.data.outcome, "undone");
});

test("edits to a matched bill payment don't stop the match being undone", async () => {
  const id = "tx-vendor-2400";
  await api.updateTransaction({ ...tx(id), body: { selectedMatchId: "cand-104" } });
  await approve(id);
  editInQuickBooks(id, { syncToken: "5", memo: "Edited" });
  assert.equal((await undo(id)).data.data.effect, "match_removed");
});

test("a correction posts once, after approval, and then rules out undo", async () => {
  const row = tx("tx-adobe-240");
  const body = { toCategory: "Software Expense", memo: "Wrong category in October" } as const;
  await fails(api.saveCorrection({ ...tx("tx-slack-180"), body }), "INVALID_STATE");
  await fails(api.approveCorrection(row), "INVALID_STATE");
  await fails(
    api.saveCorrection({ ...row, body: { ...body, toCategory: "Office Supplies" } }),
    "INVALID_REQUEST",
  );

  const draftCount = async () =>
    (await api.listClients()).data.data.find((c) => c.id === "acme")!.stats.correctionDraftCount;
  await api.saveCorrection({ ...row, body });
  assert.equal(await draftCount(), 1);
  assert.equal((await api.discardCorrection(row)).data.data.correction, null);
  const draft = (await api.saveCorrection({ ...row, body })).data.data;
  assert.deepEqual([draft.correction?.status, draft.correction?.qboEntryId], ["draft", null]);

  const attempts = await Promise.allSettled([
    api.approveCorrection(row),
    api.approveCorrection(row),
  ]);
  assert.deepEqual(attempts.map((a) => a.status).toSorted(), ["fulfilled", "rejected"]);
  const posted = (await api.getTransaction(row)).data.data;
  assert.deepEqual(
    [posted.correction?.status, posted.correction?.amount, posted.correction?.fromCategory],
    ["posted", 239.88, "Office Supplies"],
  );
  assert.match(posted.correction!.qboEntryId!, /^QBO-JE-#/);
  assert.ok(posted.correction!.date > "2026-10-31");
  assert.deepEqual([posted.readiness, posted.qboEntryId], ["cleared_in_qbo", "QBO-EXP-#8702"]);
  const entries = (await api.listSyncLogs(acme)).data.data.filter((l) =>
    l.title.startsWith("Correction Posted"),
  );
  assert.equal(entries.length, 1);
  assert.equal(await draftCount(), 0);
  assert.equal((await undo("tx-adobe-240")).data.data.transaction.undoBlock?.reason, "corrected");
});

test("a payroll split needs its report and must balance", async () => {
  const gusto = tx("tx-gusto-14500");
  await fails(approve("tx-gusto-14500"), "INVALID_STATE");
  // Leaving and returning to "split" must not get around the missing report.
  await api.updateTransaction({ ...gusto, body: { proposedAction: "categorize" } });
  const back = await api.updateTransaction({ ...gusto, body: { proposedAction: "split" } });
  assert.equal(back.data.data.readiness, "missing_document");

  const split = (await api.attachPayrollReport(gusto)).data.data;
  assert.deepEqual(
    split.splitLines.map((l) => l.amount),
    [10199.3, 3100.1, 1200.6],
  );
  const [wages, ...rest] = split.splitLines;
  await api.updateTransaction({
    ...gusto,
    body: { splitLines: [{ ...wages, amount: wages.amount - 100 }, ...rest] },
  });
  const failure = await fails(approve("tx-figma-120", "tx-gusto-14500"), "SPLIT_UNBALANCED");
  assert.equal(failure.error.details[0].transactionId, "tx-gusto-14500");
  const figma = (await api.getTransaction(tx("tx-figma-120"))).data.data;
  assert.equal(figma.qboEntryId, null, "a rejected batch must post nothing");

  await api.updateTransaction({ ...gusto, body: { splitLines: split.splitLines } });
  assert.equal((await approve("tx-gusto-14500")).data.data.clearedCount, 1);
});

test("approving the same row twice at once creates one entry", async () => {
  const outcomes = await Promise.allSettled([approve("tx-figma-120"), approve("tx-figma-120")]);
  assert.deepEqual(outcomes.map((o) => o.status).toSorted(), ["fulfilled", "rejected"]);
  const stored = JSON.parse(readFileSync(stateFile, "utf8"));
  assert.equal(stored.nextQboEntryNumber, 10_002);
});

test("concurrent edits to different rows are all kept", async () => {
  const rows = (await api.listTransactions(acme)).data.data
    .filter((t) => t.readiness === "ready")
    .slice(0, 20);
  await Promise.all(
    rows.map((t) => api.updateTransaction({ ...tx(t.id), body: { memo: `memo ${t.id}` } })),
  );
  const saved = new Map((await api.listTransactions(acme)).data.data.map((t) => [t.id, t.memo]));
  for (const row of rows) assert.equal(saved.get(row.id), `memo ${row.id}`);
});

test("invalid requests are rejected", async () => {
  const figma = tx("tx-figma-120");
  await fails(api.updateTransaction({ ...figma, body: {} }), "INVALID_REQUEST");
  const readiness = { readiness: "cleared_in_qbo" } as object;
  await fails(api.updateTransaction({ ...figma, body: readiness }), "INVALID_REQUEST");
  await fails(
    api.updateTransaction({ ...figma, body: { selectedMatchId: "nope" } }),
    "INVALID_REQUEST",
  );
  const thirds = { splitLines: [{ category: "Utilities", memo: "", amount: 1.005 }] } as const;
  const failure = await fails(
    api.updateTransaction({ ...figma, body: { splitLines: [...thirds.splitLines] } }),
    "INVALID_REQUEST",
  );
  assert.equal(failure.error.details[0].path, "splitLines.0.amount");
  await fails(api.listSyncLogs({ ...acme, query: { limit: 0 } }), "INVALID_REQUEST");
  await fails(api.listTransactions({ ...acme, query: { accountId: "nope" } }), "NOT_FOUND");
  await fails(api.listAccounts({ path: { clientId: "nope" } }), "NOT_FOUND");
  await fails(
    api.approveTransactions({
      path: { clientId: "kestrel" },
      body: { transactionIds: ["tx-figma-120"] },
    }),
    "NOT_FOUND",
  );
});

test("a reset wins over an approval that is still running", async () => {
  const running = fails(approve("tx-figma-120"), "DEMO_RESET");
  await new Promise((resolve) => setTimeout(resolve, 300));
  const { counts } = (await api.resetDemo()).data.data;
  assert.deepEqual(counts, { clients: 12, accounts: 34, transactions: 1244, logs: 9 });
  await running;
  assert.equal((await api.getTransaction(tx("tx-figma-120"))).data.data.readiness, "ready");
});

/** Opens an address the way a returning browser would, without following the redirect. */
const visit = (address: string, lastPlace?: string) =>
  fetch(`${BASE}${address}`, {
    redirect: "manual",
    headers:
      lastPlace === undefined
        ? {}
        : { Cookie: `${LAST_PLACE_COOKIE}=${encodeURIComponent(lastPlace)}` },
  });

async function resumesAt(address: string, lastPlace?: string) {
  const response = await visit(address, lastPlace);
  assert.equal(response.status, 307);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const url = new URL(response.headers.get("Location")!, BASE);
  assert.equal(url.origin + url.pathname, `${BASE}/`);
  return url.search;
}

test("a place survives the trip through the URL, and junk falls back to defaults", () => {
  const place: Place = {
    client: "kestrel",
    view: "table",
    account: "visa",
    tab: "review",
    q: "café & co = 50%",
    row: "ks-venmo-410",
    chat: "inbox",
    log: true,
  };
  assert.deepEqual(parsePlace(new URLSearchParams(placeToSearch(place))), place);
  assert.equal(placeToSearch(DEFAULT_PLACE), "?client=acme");
  const junk = new URLSearchParams("client=../x&view=grid&account=a/b&tab=no&row=<b>&log=yes");
  assert.deepEqual(parsePlace(junk), DEFAULT_PLACE);
});

test("the bare address resumes the last place, and only ever inside the app", async () => {
  const last = "?client=kestrel&view=table&row=ks-venmo-410";
  assert.equal(await resumesAt("/"), "?client=acme");
  assert.equal(await resumesAt("/", last), last);
  for (const bad of ["https://evil.example/?client=x/y", "//evil.example", "%E0%A4%A", ""]) {
    assert.equal(await resumesAt("/", bad), "?client=acme");
  }
  // A link to somewhere wins over the last place.
  assert.equal((await visit("/?client=acme", last)).status, 200);
});

test("the server sends the right view first, so returning doesn't flash the board", async () => {
  const table = await (await visit("/?client=acme&view=table&q=figma")).text();
  assert.match(table, /Search merchant, bank text/);
  assert.match(table, /value="figma"/);
  assert.doesNotMatch(table, /P0 · Sync/);
  assert.match(await (await visit("/?client=acme")).text(), /P0 · Sync/);
});

test("changes survive a restart", async () => {
  await api.updateTransaction({ ...tx("tx-figma-120"), body: { memo: "Before restart" } });
  await stop();
  await start();
  assert.equal((await api.getTransaction(tx("tx-figma-120"))).data.data.memo, "Before restart");
});

test("reset recovers from a damaged file", async () => {
  writeFileSync(stateFile, "{ not json");
  await fails(api.listClients(), "STATE_UNREADABLE");
  assert.equal((await api.resetDemo()).data.data.counts.transactions, 1244);
  assert.equal((await api.listClients()).data.data.length, 12);
});
