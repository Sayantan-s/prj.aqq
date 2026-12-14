# Bank Feed API: Low-Level Design

**Status:** built, and the UI runs on it ([section 9](#9-how-the-ui-uses-it)) · **Date:** 2026-12-13 · **Replaces:** `src/lib/mock-data.ts` as the app's data source

## 1. Summary

The bank feed demo used to keep all its data in `src/lib/mock-data.ts` and all its behaviour in `BankFeedWorkspace.tsx`. This design moved both behind Next.js Route Handlers:

- **State that changes** (accounts, transactions, sync logs) lives in one JSON file on the server.
- **Data that never changes** (categories, client profiles, seed rows, scripted replies) stays as TypeScript literals.
- **The client** reads through `GET` endpoints and changes state only through endpoints named after what the accountant is doing: pull, approve, finish match, undo.
- **`POST /api/demo/reset`** restores the original state.

Moving only the reads would not be enough. Every change was simulated in the browser, so the JSON would never have changed and there would have been nothing to reset.

### Goals

1. One source of truth that survives a page reload and a server restart.
2. Typed contracts, validated at runtime and shared by server and client.
3. The brief's rules enforced by the server: approval before posting, no duplicate entries, balanced splits, and pull retries that keep existing work.
4. A reset that always works, even when the state file is damaged.

### Non-goals

- Real QuickBooks, AI, file parsing or messaging. These stay simulated.
- Authentication, or separate state per visitor. Everyone using a server shares its state.
- Serverless hosting such as Vercel. See [section 10](#10-limits).

## 2. Where the data came from

| Export in `mock-data.ts` | Contents | Changes at runtime? | New home |
| :--- | :--- | :--- | :--- |
| `CATEGORY_OPTIONS` | 14 categories | No | Shared literal |
| `CLIENT_PROFILES` | 12 clients | No | Server literal, served by `GET /api/clients` |
| `INITIAL_ACCOUNTS` | 34 accounts | Yes | JSON state, seeded from a literal |
| `INITIAL_TRANSACTIONS` | 1,244 rows: 36 scenario, the rest generated | Yes | JSON state, seeded from a literal |
| `INITIAL_SYNC_LOGS` | 9 events | Yes, grows | JSON state, seeded from a literal |
| `MISSING_SYNC_ROWS` | 35 rows a pull retry recovers | No | Server-only literal |

Facts the design relies on:

- Transaction ids are unique across all clients. **Account ids are not**: `visa` exists under several clients, so an account is always addressed by client and account id together.
- The largest client has 163 rows (172 after recovery), and the full transaction set is about 650 KB of JSON.
- `faultTriggerOnApprove` and the missing rows script the demo. The client must not see them, because they give away what is about to go wrong.

## 3. Architecture

```text
Browser ──fetch──▶ src/app/api/**/route.ts      parse, validate, map errors
                          │
                          ▼
                   src/server/bank-feed/
                     service.ts                 business rules and transitions
                     store.ts                   read / update / reset
                     seed.ts, scripts.ts        literals
                          │
                          ▼
                   .data/bank-feed.json         git-ignored
```

| File | Responsibility |
| :--- | :--- |
| `src/lib/bank-feed/constants.ts` | Shared literals, and the union types derived from them |
| `src/lib/bank-feed/contracts.ts` | Request and response schemas and types |
| `src/lib/bank-feed/operations.ts` | Every endpoint: method, path, inputs, output and failure statuses |
| `src/lib/api/` | Generated client and TanStack Query options ([section 6](#type-safety-and-codegen)) |
| `src/server/bank-feed/seed-data.ts` | Account blueprints, scenario rows, routine templates, missing rows (moved from `mock-data.ts`) |
| `src/server/bank-feed/seed-types.ts` | Types of the raw seed; the UI's types come from the generated client |
| `src/server/bank-feed/seed.ts` | `buildSeed(now)`: converts the raw seed to the stored shape |
| `src/server/bank-feed/scripts.ts` | Scripted client replies, payroll ratios, simulated latencies |
| `src/server/bank-feed/store.ts` | The only code that touches the JSON file |
| `src/server/bank-feed/service.ts` | One function per operation; knows nothing about HTTP |
| `src/server/http.ts` | `handleApi`: response envelope, `requestId` and error mapping |
| `src/app/api/**/route.ts` | Thin handlers that call the service |

Handlers use Next.js 16 conventions: `ctx: RouteContext<"/api/...">`, with `params` awaited. `cacheComponents` is on, so a `GET` handler that touches no request-time data is prerendered at build. Every handler therefore runs through `handleApi`, which calls `await connection()` first, and none use `"use cache"`.

## 4. Literals

These stay in code as `as const` arrays, so runtime values and types cannot drift apart:

```ts
export const CATEGORIES = [
  "Software Expense",
  "Office Supplies",
  "Travel & Meals",
  "Cloud Infrastructure",
  "Telecom & Internet",
  "Cost of Goods Sold",
  "Equipment Rental",
  "Utilities",
  "Owner Draw (Personal)",
  "Payroll: Wages & Salaries",
  "Payroll: Employer Taxes",
  "Payroll: Benefits & 401(k)",
  "Professional Services",
  "Uncategorized Expense",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const ACTION_TYPES = ["categorize", "match", "split"] as const;
export const ACCOUNT_TYPES = ["checking", "credit_card"] as const;
export const SYNC_STATUSES = ["synced", "incomplete_pull", "no_new_rows"] as const;
export const READINESS = [
  "ready",
  "needs_choice",
  "missing_document",
  "waiting_on_client",
  "client_replied",
  "partial_qbo_match_pending",
  "cleared_in_qbo",
] as const;
export const QBO_CHECK_STATUSES = ["unconfirmed_timeout", "match_failed", "verified"] as const;
export const LOG_ACTORS = ["aqqrue_sync", "accountant", "qbo_api", "fault"] as const;
```

Categories have no endpoint. They never change, and the inspector can import them directly.

**In-flight states are not stored.** `syncing`, `syncing_to_qbo` and `undoing_qbo` describe a request in progress, so the client shows them while it waits. If they were saved, a server restart mid-request would leave a row stuck.

Server-only literals:

| Literal | Value |
| :--- | :--- |
| Payroll split | Wages 70.34%, taxes 21.38%, benefits take the remainder so the lines always add up |
| Payroll file name | Chosen by provider: Rippling, ADP, otherwise Gusto |
| Client replies | Keyed by transaction id, with one default reply |
| Latency (ms) | `LATENCY_MS` in `scripts.ts` |

## 5. Stored state

```ts
interface DemoState {
  schemaVersion: 4;
  seedId: string; // new UUID on every seed or reset
  seededAt: string; // ISO 8601
  nextQboEntryNumber: number; // starts at 10001, above every seeded entry number
  accounts: StoredAccount[]; // Account plus clientId
  transactions: StoredTransaction[]; // Transaction plus faultTriggerOnApprove, pendingReply, unreadReplies, qboEntry and postedSyncToken
  logs: SyncLog[]; // newest first
  inbox: IncomingMessage[]; // every client reply since the seed, oldest first
}
```

### Store interface

```ts
interface BankFeedStore {
  read(): Promise<DemoState>;
  update<T>(mutate: (draft: DemoState) => T): Promise<T>;
  reset(): Promise<DemoState>;
}
```

- **First use:** if the file does not exist, the store writes `buildSeed(now)`.
- **Reads** load the file on each request. This keeps behaviour correct across separately bundled handlers and dev reloads.
- **Writes** run one at a time through a promise queue held on `globalThis`. `mutate` is synchronous; if it throws, nothing is written.
- **Atomic replace:** the store writes a temporary file in the same folder and renames it, so a reader never sees a partial file.
- **Schema change:** a different `schemaVersion` causes a reseed.
- **Damaged file:** requests return `500 STATE_UNREADABLE`. `reset()` does not read the old file, so it still recovers.

### Simulated latency

A slow operation waits **before** it enters the write queue, so one slow request never blocks another. It then checks its preconditions and writes in a single `update`.

It also records `seedId` before waiting. If the id has changed by the time it writes, a reset happened in between, and the request fails with `409 DEMO_RESET` instead of changing the fresh state.

## 6. Contracts

### Conventions

| Topic | Rule |
| :--- | :--- |
| Envelope | Every response is `{ success, data, error, requestId }` ([below](#response-envelope)) |
| Money | Dollars as a JSON number with at most 2 decimals; negative means outflow. Sums are compared in integer cents. |
| Dates | `date` is `YYYY-MM-DD`. Every other time is ISO 8601 UTC. |
| Absent values | `null` in responses, never a missing key |
| Request bodies | Strict: unknown fields are rejected with `400` |
| Caching | `Cache-Control: no-store` on every response |

Labels such as `"2 mins ago"` are stored as text today and never update. `buildSeed(now)` converts those labels into timestamps. The client formats them for display.

### Response envelope

Every endpoint returns the same four keys, on success and on failure:

```ts
interface ApiSuccess<T> {
  success: true;
  data: T;
  error: null;
  requestId: string;
}

interface ApiFailure {
  success: false;
  data: null;
  error: ApiError; // see Errors
  requestId: string;
}

type ApiResponse<T> = ApiSuccess<T> | ApiFailure;
```

- **All four keys are always present.** Because the type is a union on `success`, checking it tells TypeScript whether `data` or `error` is set.
- **`success` always agrees with the HTTP status:** `true` for 2xx, `false` for 4xx and 5xx. Status codes keep their normal meaning; a failure is never sent as `200`.
- **`success` means the API handled the request,** not that QuickBooks cleared every row. A partial approval is `success: true` with `matchPendingCount` above zero, so the client must check the results too.
- **`requestId`** is a UUID the server creates for each request. It is also sent as the `X-Request-Id` header and included in the server's error logs. It is for tracing only and does not prevent duplicate requests.

The response types in the rest of this document describe `data` only.

One wrapper, `handleApi` in `src/server/http.ts`, builds the envelope for every handler. It calls `await connection()`, creates the `requestId`, runs the handler, and turns thrown errors into an `ApiFailure`. The order matters: creating a random id before `connection()` would happen during prerendering.

Responses that Next.js sends itself, such as `405` for an unsupported method or `404` for an unknown path, don't reach a handler and have no envelope. The client turns a body that isn't an envelope into a generic `ApiFailure`.

### Resources

```ts
interface ClientSummary {
  id: string;
  name: string;
  contactName: string;
  modeLabel: string;
  description: string;
  stats: {
    pulledCount: number;
    qboForReviewCount: number;
    accountCount: number; // sizes the loading state
    incompleteAccountCount: number;
    matchChoiceCount: number; // needs_choice
    qboFaultCount: number; // partial_qbo_match_pending
    clearedCount: number; // qboBankRowCleared
    needsInputCount: number; // waiting_on_client, or missing_document that isn't a split
    waitingCount: number; // the waiting_on_client part of needsInputCount
    unreadReplyCount: number; // client_replied
    correctionDraftCount: number; // corrections waiting for approval
  };
  nextReplyTransactionId: string | null; // target for the "Client Replies" button
}

interface Account {
  id: string; // unique within its client only
  clientId: string;
  name: string;
  mask: string;
  type: AccountType;
  qboForReviewCount: number; // as of lastCheckedAt
  aqqruePulledCount: number; // as of lastCheckedAt
  lastCheckedAt: string;
  syncStatus: SyncStatus;
  faultReason: string | null;
}

interface Transaction {
  id: string;
  clientId: string;
  accountId: string;
  date: string;
  bankDescription: string;
  cleanMerchant: string;
  vendorName: string;
  amount: number;
  userEdited: boolean;
  priorNote: string | null;
  suggestedForBulk: boolean;

  aiConfidence: number; // 0-100; never used to decide readiness
  aiExplanation: string;
  readiness: Readiness;

  proposedAction: ActionType;
  proposedCategory: Category;
  memo: string;
  rememberRule: boolean;

  matchCandidates: MatchCandidate[];
  selectedMatchId: string | null;

  savedTask: SavedTask | null;
  reportAttached: boolean;
  reportFileName: string | null;
  splitLines: SplitLine[];

  clientMessages: ClientMessage[];
  askedAt: string | null;

  qboEntryId: string | null;
  qboBankRowCleared: boolean;
  qboCheckStatus: QboCheckStatus | null;
  qboSyncNote: string | null;
}

interface SplitLine {
  id: string;
  category: Category;
  memo: string;
  amount: number; // 0 or more
}

interface SyncLog {
  id: string;
  clientId: string;
  timestamp: string;
  actor: LogActor;
  title: string;
  detail: string;
}
```

`MatchCandidate`, `SavedTask` (today's `SavedTaskRule`) and `ClientMessage` keep their current fields, except that the message `timestamp` becomes ISO 8601.

Differences from today's `BankTransaction`:

| Today | Contract | Why |
| :--- | :--- | :--- |
| `selectedForBulk` | `suggestedForBulk`, read-only | Which boxes are ticked is screen state. The server suggests a starting selection, the client owns it, and approval sends explicit ids. |
| `askedAgoLabel` | `askedAt` | A timestamp stays correct as time passes. |
| `faultTriggerOnApprove` | Not returned | It would reveal the scripted failure. |

### Endpoints

| # | Method and path | Purpose |
| :-- | :--- | :--- |
| 1 | `GET /api/clients` | Clients with live counts, for the switcher |
| 2 | `GET /api/clients/{clientId}/accounts` | Accounts and sync health |
| 3 | `GET /api/clients/{clientId}/transactions` | Rows for the board and table |
| 4 | `GET /api/clients/{clientId}/sync-logs` | Activity log |
| 5 | `GET /api/transactions/{transactionId}` | One row |
| 6 | `PATCH /api/transactions/{transactionId}` | Edit a proposal |
| 7 | `POST /api/clients/{clientId}/accounts/{accountId}/pull` | Pull or retry the feed |
| 8 | `POST /api/clients/{clientId}/approvals` | Approve one or more rows |
| 9 | `POST /api/transactions/{transactionId}/finish-match` | Finish a failed match |
| 10 | `POST /api/transactions/{transactionId}/recheck` | Re-check an unconfirmed row |
| 11 | `POST /api/transactions/{transactionId}/undo` | Undo a cleared row |
| 12 | `POST /api/transactions/{transactionId}/questions` | Ask the client |
| 13 | `POST /api/transactions/{transactionId}/payroll-report` | Attach the mock report |
| 14 | `POST /api/demo/transactions/{transactionId}/client-reply` | Simulate the client replying |
| 15 | `POST /api/demo/reset` | Restore the original state |
| 16 | `GET /api/messages/incoming` | Poll for new client replies, across all clients |
| 17 | `GET /api/conversations` | Every client conversation, latest message first |
| 18 | `POST /api/transactions/{transactionId}/messages/read` | Mark a conversation as read |
| 19 | `POST /api/transactions/{transactionId}/accept-qbo-version` | Keep edits made in QuickBooks |
| 20 | `PUT /api/transactions/{transactionId}/correction` | Draft a correction; posts nothing |
| 21 | `DELETE /api/transactions/{transactionId}/correction` | Discard the draft |
| 22 | `POST /api/transactions/{transactionId}/correction/approve` | Post the correction |

Endpoints under `/api/demo` stand in for outside events and have no production equivalent.

#### 1–5. Reads

| Endpoint | `data` | Notes |
| :--- | :--- | :--- |
| `GET /api/clients` | `ClientSummary[]` | Counts are computed on read, never stored |
| `GET .../accounts` | `Account[]` | Seed order; the client sorts faults first |
| `GET .../transactions` | `Transaction[]` | Optional `accountId` and `readiness` filters; `readiness` can repeat |
| `GET .../sync-logs` | `SyncLog[]` | Newest first; `limit` 1–200, default 50 |
| `GET /api/transactions/{id}` | `Transaction` | |

An unknown client or transaction returns `404`. An unknown `accountId` filter also returns `404`, and an invalid `readiness` or `limit` returns `400`.

The transaction list is **not paginated**. The board needs every row to fill its columns and totals, and even the brief's 500-row client is a few hundred kilobytes. Text search stays in the browser for the same reason.

#### 6. Edit a proposal

```ts
// PATCH body: at least one field
interface UpdateTransactionRequest {
  proposedAction?: ActionType;
  proposedCategory?: Category;
  vendorName?: string; // 1-200 characters
  memo?: string; // 0-500 characters
  rememberRule?: boolean;
  selectedMatchId?: string | null; // must be one of the row's candidates
  splitLines?: Array<{ id?: string; category: Category; memo: string; amount: number }>; // full replacement
}
// 200 → Transaction
```

- `readiness` and `userEdited` cannot be sent. The server works out readiness ([section 7](#7-state-rules)) and sets `userEdited`, except when only `rememberRule` changed.
- The server assigns an id to any split line without one.
- A split that doesn't add up **can be saved**, because the accountant may be halfway through. It cannot be approved.
- Switching to `split` with no lines creates one line for the full amount, as it does today.
- Rows that are cleared or partially posted return `409 INVALID_STATE`.

#### 7. Pull the feed

No body.

```ts
interface PullResponse {
  account: Account;
  recoveredTransactions: Transaction[];
}
```

Only rows whose ids are not already present are added. **Existing rows are never overwritten**, so edits survive a retry. `aqqruePulledCount` becomes the number actually present, not a copy of the QuickBooks count. The status becomes `synced` if rows were recovered, or `no_new_rows` if there was nothing to fetch. Calling it again is safe.

```json
{
  "success": true,
  "data": {
    "account": {
      "id": "visa",
      "clientId": "acme",
      "name": "Chase Ink Visa",
      "mask": "••9014",
      "type": "credit_card",
      "qboForReviewCount": 42,
      "aqqruePulledCount": 42,
      "lastCheckedAt": "2026-12-13T15:30:00.000Z",
      "syncStatus": "synced",
      "faultReason": null
    },
    "recoveredTransactions": [
      "two Transaction objects: tx-linear-96 and tx-openai-200"
    ]
  },
  "error": null,
  "requestId": "0b9f6a52-3c1d-4e7a-8f25-6d1e9c40b7a1"
}
```

#### 8. Approve rows

```ts
interface ApprovalRequest {
  transactionIds: string[]; // 1-500, no duplicates, all belonging to this client
}
interface ApprovalResponse {
  clearedCount: number;
  matchPendingCount: number;
  results: Array<{
    transactionId: string;
    outcome: "cleared" | "match_pending";
    transaction: Transaction;
  }>;
}
```

There are two separate kinds of failure:

- **The request is wrong.** If any row can't be approved, nothing is posted. The response is `409` or `422` and lists every failing row in `details`.
- **QuickBooks only partly succeeds.** This returns `200`. The entry exists but the bank row hasn't matched, so the row comes back as `match_pending`.

```json
{
  "success": true,
  "data": {
    "clearedCount": 9,
    "matchPendingCount": 1,
    "results": [
      {
        "transactionId": "tx-datadog-320",
        "outcome": "match_pending",
        "transaction": "Transaction with readiness partial_qbo_match_pending and qboEntryId QBO-EXP-#10001"
      }
    ]
  },
  "error": null,
  "requestId": "0b9f6a52-3c1d-4e7a-8f25-6d1e9c40b7a2"
}
```

(The nine cleared results are left out, and the transaction is abbreviated.)

A row can be approved when all of these hold:

| Check | Failure |
| :--- | :--- |
| `readiness` is `ready` or `client_replied` | `409 INVALID_STATE` |
| A match has a selected candidate | `422 MATCH_NOT_SELECTED` |
| A split has its report or manual lines | `422 REPORT_REQUIRED` |
| Split lines add up to the bank amount, in cents | `422 SPLIT_UNBALANCED` |

If rows fail for different reasons, the response uses the first applicable code in table order, and `details` gives each row's own code.

**Entry ids:** new entries are numbered from `nextQboEntryNumber`. A match creates no entry, so its `qboEntryId` is the existing entry's reference, such as `Bill Payment #104`.

#### 9–10. Recover a partial result

No body. Both return the updated `Transaction`.

| Endpoint | Requires `partial_qbo_match_pending` and | Result |
| :--- | :--- | :--- |
| `finish-match` | `qboCheckStatus: "match_failed"` | Links the bank row to the existing entry |
| `recheck` | `qboCheckStatus: "unconfirmed_timeout"` | Confirms the earlier post cleared |

Neither touches `nextQboEntryNumber` or changes `qboEntryId`, so **neither can create a second entry**. Finishing a match also clears the scripted fault, so the row doesn't fail again if it is undone and re-approved.

#### 11. Undo

Requires `cleared_in_qbo`. Undo re-reads the QuickBooks entry first, because people can change it without Aqqrue knowing.

```ts
interface UndoRequest {
  overwriteSyncToken?: string; // discard the QuickBooks edits in this version
}

interface UndoResult {
  outcome: "undone" | "blocked" | "edited_in_qbo";
  effect: "entry_voided" | "match_removed" | null; // null unless undone
  transaction: Transaction; // undoBlock says why it stopped
}
```

| QuickBooks says | Outcome | `undoBlock.reason` |
| :--- | :--- | :--- |
| A correction was already posted | `blocked` | `corrected` |
| The entry is reconciled | `blocked` | `reconciled` |
| Its date is in a closed period | `blocked` | `period_closed` |
| Its `syncToken` changed since Aqqrue posted | `edited_in_qbo` | `edited_in_qbo`, with who, when and each changed field |
| None of these | `undone` | null |

- **The first matching row wins**, so a lock can never be overridden, even when the entry was also edited.
- **A stopped undo is a normal answer** (`200`), not an error, and changes only `undoBlock`. It is stored, so it survives a reload.
- **`overwriteSyncToken` covers only the version the accountant saw.** If QuickBooks changed again, undo stops with the new differences.
- **Edits to a matched entry don't stop an undo**, since that only unmatches the row.
- When it is undone, the row returns to `ready`, its QuickBooks fields are cleared and the accountant's edits are kept.

#### 19. Accept the QuickBooks version

Body `{ syncToken }`. Copies the entry's vendor, category, memo and split lines to the row, which stays cleared and can be undone later. If the token is out of date, nothing is copied: `accepted` is false and `undoBlock` is refreshed.

#### 20–22. Corrections

For an expense that can't be undone because it is reconciled or in a closed period. A correction is a separate journal entry dated today, with its own approval. Undo never creates one.

It **moves the amount between categories and leaves the bank account alone**. The money really left the bank, so reversing the whole expense would put the bank balance out.

- `PUT` takes `{ toCategory, memo }` and saves a draft. Nothing is posted.
- Approving posts it once as `QBO-JE-#…`. The original entry is unchanged, and undo is then blocked because it would count the correction twice.
- Splits and matched entries are refused with `409`; those are corrected in QuickBooks.

**Simulation.** `qboEntry` is the entry as QuickBooks holds it, and `postedSyncToken` is the version Aqqrue knows. Neither reaches the client. Acme has a row for each case: `tx-zoom-160` (edited), `tx-staples-94` (reconciled) and `tx-adobe-240` (closed through 2026-10-31).

#### 12. Ask the client

```ts
interface AskQuestionRequest {
  text: string; // 1-1000 characters after trimming
}
// 201 → Transaction
```

Adds the message, sets `askedAt`, and moves the row to `waiting_on_client`. Allowed on any row that isn't in QuickBooks yet, including one already waiting, so the accountant can send a follow-up.

The client answers by themselves 4–9 seconds later ([endpoint 16](#16-receive-client-replies)).

#### 13. Attach the payroll report

No body, because the upload is simulated. Requires an editable row with a `savedTask` and `proposedAction: "split"`; otherwise `409 INVALID_STATE`.

Returns the `Transaction` with three balanced lines, `reportAttached: true` and `readiness: "ready"`. Calling it again replaces the lines ("Replace CSV"). For the $14,500.00 Gusto row the lines are $10,199.30, $3,100.10 and $1,200.60.

#### 14. Make the client reply now

No body. Requires `waiting_on_client`. Delivers the reply immediately instead of after the delay. The UI doesn't need it; it is useful for testing and from `/docs`.

#### 15. Reset the demo

No body.

```ts
interface ResetResponse {
  seedId: string;
  seededAt: string;
  counts: { clients: number; accounts: number; transactions: number; logs: number };
}
```

```json
{
  "success": true,
  "data": {
    "seedId": "5f0c7c1e-8f0e-4a55-9d4f-0d2f6c7f9a10",
    "seededAt": "2026-12-13T15:30:00.000Z",
    "counts": {
      "clients": 12,
      "accounts": 34,
      "transactions": 1244,
      "logs": 9
    }
  },
  "error": null,
  "requestId": "0b9f6a52-3c1d-4e7a-8f25-6d1e9c40b7a3"
}
```

Reset rebuilds everything from the literals: recovered rows disappear, edits are lost, and entry numbering restarts. It affects **everyone using that server**. Afterwards the client clears its selection and refetches.

#### 16. Receive client replies

`GET /api/messages/incoming?after={cursor}`

```ts
interface IncomingMessagesResult {
  cursor: string; // send as `after` on the next poll
  messages: Array<{
    clientId: string;
    clientName: string;
    transactionId: string;
    merchant: string;
    message: ClientMessage;
  }>; // oldest first
  typingTransactionIds: string[]; // a reply is about to land
}
```

- **No timer runs on the server.** Asking a question stores when the reply is due, and the next read after that time delivers it. Replies therefore survive a reload or a restart.
- **The first poll sends no cursor** and gets no messages, only a cursor. Old messages never appear as new.
- **A cursor from before a reset** is treated the same way.
- **The accountant's work wins.** A reply fills in the category and memo only if they haven't been edited since the question was sent. If the row has already moved on, the message is added and nothing else changes.
- **Scripts:** the first reply explains the charge, payroll rows get a reply about the report, and later messages get a short follow-up.

In the UI, use the hook:

```tsx
useIncomingMessages(({ clientName, merchant, message, transactionId }) => {
  showToast({ status: "info", title: `${clientName} replied on ${merchant}` });
});
```

It polls every 2 seconds and calls back once per message. Components using it share one poll. It also refreshes the rows, counts and logs. Polling pauses while the tab is hidden and catches up afterwards. It returns `typingTransactionIds`, which the messenger shows as a typing indicator.

#### 17–18. Conversations

A conversation is one transaction's thread, identified by the transaction id. The list covers every client and carries `messages`, `unreadCount` and the proposal, so the messenger needs no other request. Rows with no messages are left out. Opening a thread marks it read; unread counts are kept on the server, so they survive a reload.

Unread is not the same as `client_replied`: reading a message doesn't resume or approve the row.

### Errors

| HTTP | Code | When |
| :--- | :--- | :--- |
| 400 | `INVALID_REQUEST` | Malformed JSON, or a field fails validation |
| 404 | `NOT_FOUND` | Unknown client, account or transaction |
| 409 | `INVALID_STATE` | The row's current state doesn't allow the action |
| 409 | `DEMO_RESET` | The demo was reset while the request was running |
| 422 | `MATCH_NOT_SELECTED` | Approving a match with nothing selected |
| 422 | `REPORT_REQUIRED` | Approving a split before its report arrives |
| 422 | `SPLIT_UNBALANCED` | Split lines don't add up to the bank amount |
| 500 | `STATE_UNREADABLE` | The JSON file can't be parsed |
| 500 | `INTERNAL` | Anything unexpected; logged on the server with its `requestId`, without exposing details |

```ts
interface ApiError {
  code: ErrorCode;
  message: string; // safe to show to the accountant
  details: ErrorDetail[]; // empty when there is nothing to add
}

interface ErrorDetail {
  code: ErrorCode;
  message: string;
  path: string | null; // the invalid request field
  transactionId: string | null; // the row that failed
}
```

```json
{
  "success": false,
  "data": null,
  "error": {
    "code": "SPLIT_UNBALANCED",
    "message": "Split lines must add up to the bank amount.",
    "details": [
      {
        "transactionId": "tx-gusto-14500",
        "code": "SPLIT_UNBALANCED",
        "message": "Lines total $14,400.00; the bank amount is $14,500.00.",
        "path": null
      }
    ]
  },
  "requestId": "0b9f6a52-3c1d-4e7a-8f25-6d1e9c40b7a4"
}
```

### Validation

`contracts.ts` uses **zod** and derives its types from the schemas, so each contract is written once. `handleApi` validates every request with them, and parses every response too, which also strips server-only fields such as `faultTriggerOnApprove`.

### Type safety and codegen

```text
contracts.ts + operations.ts      Zod: the single source
   │                 │
   ▼                 ▼  yarn codegen
handleApi        openapi.json
types and            │
validates            ▼
handlers         src/lib/api/generated      types, fetch client, TanStack Query options
```

- **Server:** `handleApi(operations.x, handler)` types the handler's input and its return value.
- **Client:** `@hey-api/openapi-ts` generates one `...Options()` per query and one `...Mutation()` per action.
- **Drift:** codegen fails if a route file and `operations.ts` disagree. `yarn codegen:check` fails if the generated files aren't committed and up to date, which makes it suitable for CI.

To add or change an endpoint: edit the schema and `operations.ts`, write the route with `handleApi`, then run `yarn codegen`.

Import from `@/lib/api`, never from `generated/`, so that error handling is always installed:

```tsx
const { data, error } = useQuery({
  ...listTransactionsOptions({ path: { clientId } }),
  select: unwrap, // Transaction[] instead of the envelope
});

const approve = useMutation({
  ...approveTransactionsMutation(),
  onSuccess: ({ data }) => data.matchPendingCount, // check this, not just success
  onError: (failure) => failure.error.message,
});
approve.mutate({ path: { clientId }, body: { transactionIds } });
```

- **Errors** are always an `ApiFailure`, including dropped connections and Next.js error pages, which the client converts.
- **Refreshing is automatic.** `ApiProvider`, in the root layout, refetches the queries on screen after every mutation, whether it succeeds or fails.

## 7. State rules

| From | Trigger | To |
| :--- | :--- | :--- |
| `needs_choice` | Select a match, or switch to categorize or split | `ready` |
| `ready` | Switch to match, or clear the selection, leaving none | `needs_choice` |
| `missing_document` | Categorize with anything except `Uncategorized Expense` | `ready` |
| `missing_document` (payroll split) | Attach the report | `ready` |
| `missing_document` (manual split) | Give every line a real category | `ready` |
| `ready`, `needs_choice`, `missing_document`, `client_replied` | Ask the client | `waiting_on_client` |
| `waiting_on_client` | Ask a follow-up | `waiting_on_client` |
| `waiting_on_client` | Client replies | `client_replied` |
| `ready`, `client_replied` | Approve, QuickBooks clears it | `cleared_in_qbo` |
| `ready`, `client_replied` | Approve, entry created but not matched | `partial_qbo_match_pending` |
| `partial_qbo_match_pending` | Finish match or re-check | `cleared_in_qbo` |
| `cleared_in_qbo` | Undo confirmed | `ready` |
| `cleared_in_qbo` | Undo stopped, QuickBooks version kept, or correction posted | `cleared_in_qbo` |

Editing a `waiting_on_client` or `client_replied` row keeps its state. Approval checks the match and split separately, so an incomplete row still can't be posted.

Each change and its log entry are written in the same `update`. Field edits are not logged, as today.

### Rules the server guarantees

1. Only the approvals endpoint can create a QuickBooks entry.
2. A row with a `qboEntryId` can't be approved again until it is undone.
3. Approving the same row twice creates one entry. The second request gets `409`.
4. Confidence never affects readiness.

If a response is lost, the client should **refetch rather than resend**. Rule 3 makes a resend harmless but it returns `409`, so idempotency keys aren't needed.

## 8. Behaviour changes

Where this design deliberately differs from the original browser-only prototype:

| Before | Now | Why |
| :--- | :--- | :--- |
| Undo always logs "ledger entry voided" | Says whether an entry was voided or a match removed | Undoing a match must not void an existing payment |
| The partial entry is always `#8831`; others are numbered by list position | Numbers come from a counter | List-based numbers can collide |
| A match gets a made-up `QBO-MCH-#…` id | Uses the existing entry's reference | A match creates nothing |
| A pull copies the QuickBooks count into the pulled count | Counts the rows actually present | Copying would hide a gap that is still open |
| A reply can be simulated before a question is sent | Requires `waiting_on_client` | Matches the brief's flow |

## 9. How the UI uses it

| File in `src/components/bank-feed/` | Does |
| :--- | :--- |
| `use-bank-feed.ts` | Reads endpoints 1–4 for the active client, in parallel |
| `use-row-edits.ts` | Shows edits at once and saves them with endpoint 6 |
| `BankFeedWorkspace.tsx` | Runs the actions (endpoints 7–13) and the toasts |

`src/components/messenger/` uses endpoints 12, 17 and 18, and `useIncomingMessages` for replies and typing.

- Vendor, memo and split amounts change on every keystroke, so `use-row-edits` keeps a local draft and saves it after 400 ms without typing.
- It sends one `PATCH` at a time per row, and approval waits for any unsaved edit.
- A failed action shows the API's message. `500` errors also show the `requestId`, so they can be found in the logs.
- Any finished mutation refetches the rows, counts and logs.
- Loading skeletons take their counts from endpoint 1, so a client switch reserves the right number of accounts and cards.

## 10. Limits

- **One server process only.** The write queue is in memory, so two processes sharing the file could lose each other's changes.
- **Not for serverless hosting.** The filesystem there is read-only or temporary. Supporting it means a new `BankFeedStore` backed by a hosted store; the endpoints and contracts stay the same.
- **No authentication.** Anyone who can reach the server can change or reset the demo, so don't expose it publicly.
- **Last write wins** when two tabs edit the same row.

## 11. Acceptance checks

`yarn test:api` builds the app and runs these through the generated client, against its own server and a temporary state file.

| # | Check | Expected |
| :-- | :--- | :--- |
| 1 | Read Acme's accounts | Visa shows 40 of 42, `incomplete_pull` |
| 2 | Edit `tx-figma-120`, then pull Visa | Two rows recovered, the Figma edit is kept, Visa shows 42 of 42 |
| 3 | Pull Visa again | No rows recovered, `no_new_rows` |
| 4 | Approve `tx-vendor-2400` without a match | `409 INVALID_STATE` |
| 5 | Select `cand-104`, approve, then undo | `qboEntryId` is `Bill Payment #104`; undo returns `match_removed` |
| 6 | Ask about `tx-amazon-86`, then simulate the reply | `waiting_on_client`, then `client_replied` |
| 7 | Approve nine ready rows plus `tx-datadog-320` | 9 cleared, 1 match pending |
| 8 | Finish that match | Cleared with the same `qboEntryId` |
| 9 | Attach the Gusto report, change a line by $100, approve | `422 SPLIT_UNBALANCED` |
| 10 | Approve the same row twice at the same time | One `200`, one `409`, one entry |
| 11 | Restart the server | Changes are still there |
| 12 | Reset while an approval is running | The approval returns `409 DEMO_RESET` |
| 13 | Damage the JSON file, then reset | Reads fail with `STATE_UNREADABLE`; reset restores 1,244 rows |
| 14 | Search all responses for `faultTriggerOnApprove` | Never present |
| 15 | Check one success and one failure from each endpoint | All four envelope keys present, `success` agrees with the HTTP status, and `requestId` equals the `X-Request-Id` header |
| 16 | List conversations, then mark one read | Covers several clients, newest first; its unread count becomes 0 |
| 17 | Undo `tx-staples-94` and `tx-adobe-240` | `blocked`; only `undoBlock` changes |
| 18 | Undo `tx-zoom-160`, then change it again in QuickBooks and overwrite | Stops with the new differences; a lock can't be forced; the current token works |
| 19 | Accept the QuickBooks version of `tx-zoom-160`, then undo | Values copied, then `undone` |
| 20 | Edit a matched bill payment in QuickBooks, then undo the match | `match_removed` |
| 21 | Approve a correction twice at once | One entry posted; undo is then blocked |

Also run `yarn build` and confirm every `/api` route is listed as dynamic, and that reading `.data/` causes no file-tracing warnings.
