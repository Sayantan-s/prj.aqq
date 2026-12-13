# Incomplete Feed Pull Detection & Non-Destructive Retry

> **Scenario:** You open a client (`Acme Robotics Inc.`) with a checking account (`Mercury Checking ••4821`), a Visa (`Chase Ink Visa ••9014`), and an Amex (`Amex Business Gold ••1008`). You refresh Visa: QuickBooks Online shows **42** items in *For Review*, but only **40** came into Aqqrue.
>
> **Questions answered:**
> 1. *What tells you the pull is incomplete?*
> 2. *How do you retry while keeping the work you've already started?*
> 3. *How we have solved this problem in the codebase.*

---

## 1. Why This Problem Happens

QuickBooks Online's public Accounting API does not expose pending bank-feed rows in *For Review* directly. Aqqrue pulls those pending rows through a sync bridge while the accountant works inside Aqqrue's triage workspace.

If that bridge stops mid-pull (for example, returning `40` of `42` Visa rows), two failures happen in traditional interfaces:
1. **Silent under-reporting:** A single global `Synced` pill hides *which* account dropped rows and *how many* are missing.
2. **Destructive refresh:** Re-pulling the feed overwrites or resets local edits, categorizations, split lines, and client-question threads the accountant already started.

---

## 2. How the Accountant Knows the Pull Is Incomplete

Instead of a single global sync indicator, Aqqrue surfaces **per-account sync telemetry** across five layered UI surfaces:

| Layer | Component | What the Accountant Sees |
| :--- | :--- | :--- |
| **Client Switcher & Header** | [BankFeedWorkspace.tsx](file:///Users/sayantan./Documents/prj.aqq/src/components/bank-feed/BankFeedWorkspace.tsx) | Top-bar **`Sync Faults: N`** amber pill; client badge shows **`163/172`**; `⌘K` `CommandPalette` ranks faulted clients first under **`P0 · Sync & QBO Check Faults`**. |
| **Account Strip (Sorted First)** | [AccountStrip.tsx](file:///Users/sayantan./Documents/prj.aqq/src/components/bank-feed/AccountStrip.tsx) | Accounts sort by health (`incomplete_pull` → `syncing` → healthy), pinning **Chase Ink Visa `••9014`** to the front in an amber warning card. |
| **Card Metrics & Reason** | [AccountStrip.tsx](file:///Users/sayantan./Documents/prj.aqq/src/components/bank-feed/AccountStrip.tsx) | Visa displays badge **`40/42 Pulled`**, metric comparison **`QBO 42 / Aqqrue 40`** with **`-2 missing`**, timestamp (`2 mins ago`), and `faultReason` (*"QuickBooks Online shows 42 items in 'For Review', but Aqqrue's sync bridge stopped at 40 (2 newest Visa rows missing)."*). Meanwhile, Checking shows **`In sync`** (`45/45`) and Amex shows **`No new rows`** (`18/18`, `100% matched`). |
| **P0 Triage Column** | [KanbanBoard.tsx](file:///Users/sayantan./Documents/prj.aqq/src/components/bank-feed/KanbanBoard.tsx) | The **`P0 · Sync & QBO Faults`** column creates an actionable **`Pull Gap · 40/42`** card for Chase Ink Visa alongside any partial QBO post failures. |
| **Table Filter & Sync Log** | [FeedTable.tsx](file:///Users/sayantan./Documents/prj.aqq/src/components/bank-feed/FeedTable.tsx), [SyncLogDrawer.tsx](file:///Users/sayantan./Documents/prj.aqq/src/components/bank-feed/SyncLogDrawer.tsx) | Filtering the Feed Table to Visa reveals **`Sync 2 Missing (40/42)`**. The `QBO Sync Log` drawer compares **`QBO: For Review`** per account (`40/42`) against **`QBO: Categorized`** and lists chronological sync events. |

### Distinct Account Sync States

Defined in [constants.ts](file:///Users/sayantan./Documents/prj.aqq/src/lib/bank-feed/constants.ts) (`SYNC_STATUSES`):
- **`synced`** — All QBO *For Review* rows are present (`45/45` on Mercury Checking), or missing rows were recovered.
- **`incomplete_pull`** — Fewer rows arrived in Aqqrue than QBO reports (`40/42` on Chase Ink Visa).
- **`no_new_rows`** — A check ran and confirmed QBO has zero unpulled rows (`18/18` on Amex Business Gold).

---

## 3. How the Accountant Retries Without Losing Started Work

### User Flow
1. From the **Chase Ink Visa** card in `AccountStrip` (or the P0 Kanban card, or the Feed Table toolbar when filtered to Visa), the accountant clicks **`Retry (Keep Edits)`** (or **`Sync 2 Missing (40/42)`**).
2. The `RefreshButton` ([refresh-button.tsx](file:///Users/sayantan./Documents/prj.aqq/src/components/motion/refresh-button.tsx)) animates through **`Retry (Keep Edits)` → `Pulling 2...` → `42/42 Synced`**.
3. Only the 2 missing Visa rows (`tx-linear-96` for Linear `$96.00` and `tx-openai-200` for OpenAI API `$200.00` in [seed-data.ts](file:///Users/sayantan./Documents/prj.aqq/src/server/bank-feed/seed-data.ts)) are prepended to the feed.
4. Any rows the accountant already edited—category changes, memos, selected QBO match candidates, split lines, `Waiting on Client` questions, or bulk selections—remain intact with their **`Edited`** ([FeedTable.tsx](file:///Users/sayantan./Documents/prj.aqq/src/components/bank-feed/FeedTable.tsx)) / **`Local Edit Safe`** ([InspectorDrawer.tsx](file:///Users/sayantan./Documents/prj.aqq/src/components/bank-feed/InspectorDrawer.tsx)) indicators preserved.
5. A confirmation toast (`Chase Ink Visa synced (42/42)`) and an audit log entry (`Chase Ink Visa Pull Recovered (42/42 rows)`) confirm recovery.

---

## 4. How We Have Solved This Problem (Technical Architecture)

```text
AccountStrip / KanbanBoard / FeedTable
   │  click "Retry (Keep Edits)" / "Sync 2 Missing (40/42)"
   ▼
handleRetryAccountPull("visa")  ──▶  POST /api/clients/{clientId}/accounts/{accountId}/pull
                                            │
                                            ▼
                                     service.pullAccount(clientId, accountId)
                                       1. Build Set of existing transaction IDs
                                       2. Filter incoming QBO rows: !present.has(id)
                                       3. Prepend ONLY missing rows (never overwrite)
                                       4. Recount actual stored rows for (clientId, accountId)
                                       5. Set syncStatus: "synced" | "no_new_rows"
                                       6. Append audit log entry
                                            │
                                            ▼
                                     store.update() atomic write (.data/bank-feed.json)
```

### Core Guarantees in the Implementation

1. **Idempotent, Append-Only Set Difference (Never Overwrite)**
   - **Server (`pullAccount` in [service.ts](file:///Users/sayantan./Documents/prj.aqq/src/server/bank-feed/service.ts)):**
     - Builds `present = new Set(state.transactions.map((t) => t.id))`.
     - Filters incoming rows with `!present.has(t.id)` and prepends only `recovered` rows via `state.transactions.unshift(...recovered)`.
     - Existing `StoredTransaction` records are never replaced or reset, so `userEdited`, `proposedCategory`, `memo`, `selectedMatchId`, `splitLines`, `clientMessages`, and `readiness` survive every retry.
   - **UI (`handleRetryAccountPull` in [BankFeedWorkspace.tsx](file:///Users/sayantan./Documents/prj.aqq/src/components/bank-feed/BankFeedWorkspace.tsx)):**
     - Mirrors the exact same set-difference guard inside `setTransactions((prev) => ...)` using `prevIds = new Set(prev.map((t) => t.id))` and prepending `[...toAppend, ...prev]`.

2. **Honest Row Counting (Measured, Not Assumed)**
   - In `pullAccount`, `account.aqqruePulledCount` is recomputed by counting rows actually present in state for `(clientId, accountId)`:
     ```ts
     account.aqqruePulledCount = state.transactions.filter(
       (t) => t.clientId === clientId && t.accountId === accountId,
     ).length;
     ```
   - `account.faultReason` is cleared and `syncStatus` transitions to `"synced"` (or `"no_new_rows"` if `recovered.length === 0`) **only** when `account.aqqruePulledCount >= account.qboForReviewCount`. If a retry still came up short, the remaining gap would stay visible.

3. **Client + Account Composite Addressing**
   - Account IDs like `"visa"` exist across multiple clients, so the API endpoint ([route.ts](file:///Users/sayantan./Documents/prj.aqq/src/app/api/clients/%5BclientId%5D/accounts/%5BaccountId%5D/pull/route.ts)) and `requireAccount(state, clientId, accountId)` always scope pulls by both `clientId` and `accountId`.

4. **Safe Concurrency & Atomic Persistence**
   - In [store.ts](file:///Users/sayantan./Documents/prj.aqq/src/server/bank-feed/store.ts), `store.update()` serializes mutations through `globalThis.bankFeedWrites` and writes via a temporary file + `rename` so readers never observe partial JSON.
   - `updateAfter()` in [service.ts](file:///Users/sayantan./Documents/prj.aqq/src/server/bank-feed/service.ts) checks `draft.seedId === seedId` after simulated network latency so an in-flight pull cannot corrupt a freshly reset state (`409 DEMO_RESET`).

5. **Typed API Contract & Error Handling**
   - Defined in [operations.ts](file:///Users/sayantan./Documents/prj.aqq/src/lib/bank-feed/operations.ts) (`operations.pullAccount` → `POST /api/clients/{clientId}/accounts/{accountId}/pull`) and validated via Zod schemas in [contracts.ts](file:///Users/sayantan./Documents/prj.aqq/src/lib/bank-feed/contracts.ts) (`accountSchema`, `pullResultSchema`).

---

## 5. Current Integration Status

Both the frontend retry flow (`handleRetryAccountPull` in [BankFeedWorkspace.tsx](file:///Users/sayantan./Documents/prj.aqq/src/components/bank-feed/BankFeedWorkspace.tsx)) and the backend route handler (`pullAccount` in [service.ts](file:///Users/sayantan./Documents/prj.aqq/src/server/bank-feed/service.ts) + [route.ts](file:///Users/sayantan./Documents/prj.aqq/src/app/api/clients/%5BclientId%5D/accounts/%5BaccountId%5D/pull/route.ts)) implement this exact non-destructive pull-recovery logic. As noted in [API_LLD.md](file:///Users/sayantan./Documents/prj.aqq/.docs/API_LLD.md), `BankFeedWorkspace.tsx` currently executes against local React state (`src/lib/mock-data.ts`) and is ready to be switched to the generated TanStack Query client in `src/lib/api/`.
