# Bank Feed Frontend: System Design

**Status:** built · **Date:** 2026-12-15 · **Covers:** `src/app`, `src/components`, `src/lib/bank-feed` · **API side:** [API_LLD.md](./API_LLD.md)

## 1. Summary

One page where an accountant pulls a client's bank feed, reviews what Aqqrue proposes, approves it, and checks that it cleared in QuickBooks.

Four decisions shape everything else:

1. **The server owns the facts.** The browser caches them and never keeps its own version of the rules' outcome.
2. **`readiness` drives the screen.** One field on each row decides where it appears and what can be done to it. AI confidence is only displayed.
3. **Each kind of state has one home:** server cache, URL, visit state, or the component that uses it.
4. **Screens ask for actions, not callbacks.** Anything that changes a row comes from one context.

```text
page.tsx (server)        reads the URL into a Place
   │
   ▼
BankFeedWorkspace        layout only
   │   useWorkspace      place, open row, chat, table view, reset
   │     ├─ useBankFeed      server data + unsaved edits = FeedRow[]
   │     └─ useFeedActions   what can be done, and the toast for each result
   │
   ├─ BankFeedActionsProvider ───────────── actions, read anywhere below
   │     ├─ AccountStrip
   │     ├─ KanbanBoard  or  FeedTable      two views of the same FeedRow[]
   │     ├─ InspectorDrawer ─ UndoPanel
   │     └─ SyncLogDrawer
   ├─ Messenger                             one inbox, every client
   └─ Toasts
```

## 2. Functional requirements

| # | The accountant can | Where | Built so that |
| :-- | :--- | :--- | :--- |
| F1 | See whether each account's feed is complete | `accounts/` | QuickBooks' count sits beside Aqqrue's, with the time of the last check. Incomplete accounts come first |
| F2 | Retry an incomplete pull without losing work | `accounts/`, `kanban/FaultCards` | The retry adds only missing rows; they are tagged "New" for 20 seconds |
| F3 | See what needs them next | `kanban/` | Four columns: faults, ready to resume, needs judgment, waiting on client |
| F4 | Clear routine rows quickly | `kanban/RoutineFastLane` | Routine rows are grouped by merchant and kept off the board |
| F5 | Scan, search, sort and select many rows | `table/` | Same rows as the board, virtualized |
| F6 | See why something was proposed, and change it | `inspector/` | Expense, match or split, each with its own editor |
| F7 | Split payroll when the report is missing | `inspector/split/` | The editor is replaced by what to provide. A running total shows the balance |
| F8 | Ask the client and carry on | `messenger/` | A chat belongs to one row. The reply moves that row to "ready to resume" |
| F9 | Know what will happen before approving | `confirm/`, `inspector/ApprovalFooter` | Plain words: what is created, what is linked, where the row goes |
| F10 | Tell cleared rows from stuck ones, and finish those | `kanban/`, `sync-log/` | Finishing reuses the existing entry and never creates another |
| F11 | Undo safely, or correct what is locked | `undo/` | QuickBooks is checked first. Locked entries get a separate correction |
| F12 | Switch between clients, and come back later | `workspace/ClientSwitcher`, `data/use-place` | ⌘K search, ordered by urgency. Client, view and account are remembered |

**Out of scope:** real QuickBooks, AI, file parsing and messaging, sign-in, and phone layouts.

## 3. Non-functional requirements

| Requirement | Target | How it is met |
| :--- | :--- | :--- |
| **Correctness** | Nothing reaches QuickBooks without approval, and nothing is posted twice | The server checks every rule again. Buttons only reflect them |
| **No lost work** | Edits survive closing the drawer, switching client, a failed save, or leaving the tab | Section 5.3 |
| **Honest status** | Never claim something cleared until the server says so | Edits show at once; QuickBooks actions wait for the answer |
| **Stable layout** | Nothing moves under the pointer | Exact-size skeletons and fixed-width labels ([section 7](#7-performance)) |
| **Scale** | 500 rows per client, dozens of clients | Virtualized table, bulk approval, searchable switcher |
| **Recoverable errors** | Every failure says what happened and what to do | Server message in a toast, plus a reference id when the server broke |
| **Accessibility** | Every flow works by keyboard and is announced | [Section 6](#6-accessibility), which also lists what is missing |
| **Maintainability** | Components and functions under 120 lines, one folder per feature | [Section 4](#4-component-design) |

## 4. Component design

### Layers

Imports only point down.

| Layer | Folder | Knows about |
| :--- | :--- | :--- |
| Page | `src/app` | The URL |
| Workspace | `bank-feed/workspace` | Every feature; connects them |
| Features | `bank-feed/{accounts,kanban,table,inspector,undo,sync-log,confirm}`, `messenger` | Rows and actions, not where either comes from. The messenger is the exception: it loads its own conversations |
| Data | `bank-feed/data` | The API client and the query cache |
| Shared UI | `components/shared` | Nothing about features |
| Rules | `lib/bank-feed` | Plain functions and constants, shared with the server |
| UI kit | `components/motion`, `components/agents` | Nothing about this app (installed beUI source) |

The messenger never imports from `bank-feed/`. What both need is in `components/shared` or `lib/bank-feed`.

### Patterns

- **Data as props, actions from context.** A card is given its row and calls `useBankFeedActions()` for the rest. A new action doesn't have to pass through the layers in between.
- **Two small contexts.** `BankFeedActions` covers the workspace. `Kanban` covers the board: the selected row, account labels and `askToConfirm`. Each throws if its provider is missing.
- **Variants are named, not switched by flags.** `PullGapCard`, `MatchFaultCard`, `ResumeCard`, `JudgmentCard` and `WaitingCard` share `KanbanCard`'s parts. There is no card with a dozen boolean props.
- **Fixed values are constant objects** in `enums.ts`. Looking them up through `Record<Enum, …>` makes a missing case a type error.
- **Rules are asked, not repeated.** `isCleared`, `canApprove`, `isIncomplete` and similar live in `row-rules.ts` and `account.ts`.

### Confirmations

Anything on the board that saves goes through one dialog. The question is data, not a component:

```ts
askToConfirm(confirmApprove(row, accountLabel, () => approve([row.id])));
```

`confirmations.ts` describes the question, and `ConfirmAction` shows it, waits, and stays open if the action fails. Opening the drawer, a chat or the table doesn't ask.

The drawer doesn't use the dialog for approval, because its footer already says what will happen. Undo must be held for a second instead.

## 5. State design

### 5.1 Where state lives

| Kind | Examples | Home | Lasts |
| :--- | :--- | :--- | :--- |
| Server data | Rows, accounts, logs, conversations | TanStack Query | Refetched after every action |
| Place | Client, view, account | URL, copied to a cookie | 30 days |
| Visit | Open row, chat, sync log, table tab and search | `useWorkspace` | Until reload |
| Unsaved edits | A memo being typed | `useRowEdits` | Until saved |
| In flight | Posting, undoing | `useInFlight` | Until the request ends |
| Local | An expanded card, an open picker | The component | Until it unmounts |

There is no global store. The query cache holds what is shared, and the rest has one clear owner.

**Why only three things are remembered:** returning to a half-filtered list could make rows look missing.

### 5.2 A row on screen

Views never see a raw transaction. `toFeedRow` combines four sources:

```text
saved transaction  +  unsaved edits  +  in-flight status  +  tick
                              │
                              ▼
                           FeedRow
```

Both views and the drawer read the same `FeedRow`, so they can't disagree. Counts, columns and totals are worked out while rendering and never stored.

### 5.3 Two kinds of change

| | Edits | Actions |
| :--- | :--- | :--- |
| Examples | Category, memo, split amounts | Approve, undo, finish match |
| On screen | Immediately | After the server answers |
| Why | Typing must feel instant, and an edit is easy to change back | Showing "cleared" early would be a false claim about the books |
| On failure | A rejected edit is dropped; one the server failed to handle is kept for the next save | The row returns to its previous state |

**Edits** are sent 400 ms after typing stops, or at once for pickers. Each row has one request at a time, so an older save can't land on a newer one. They are also saved when the row closes, the client changes, or the tab is hidden.

**Actions** wait for pending edits first, so what is approved is what is on screen. While a row posts, its form is `inert`.

**After any action**, success or failure, every query is refetched. One approval can change rows, counts and logs together, and a `409` means our copy is out of date. The response is written to the cache first, so the result shows without waiting.

### 5.4 The row's state machine

```mermaid
stateDiagram-v2
    needs_choice --> ready: match or category picked
    missing_document --> ready: report or category added
    missing_document --> waiting_on_client: client asked
    waiting_on_client --> client_replied
    ready --> syncing_to_qbo: approve
    client_replied --> syncing_to_qbo: approve
    syncing_to_qbo --> cleared_in_qbo
    syncing_to_qbo --> partial_qbo_match_pending: entry made, row unmatched
    partial_qbo_match_pending --> cleared_in_qbo: finish or re-check
    cleared_in_qbo --> undoing_qbo: undo
    undoing_qbo --> ready: undone
    undoing_qbo --> cleared_in_qbo: locked or edited in QuickBooks
```

The client can be asked about any row that isn't in QuickBooks yet; the diagram shows the usual case. `readiness` comes from the server, which works it out again after each edit.

`syncing_to_qbo` and `undoing_qbo` exist only in the browser. If they were stored, a server restart could leave a row stuck.

**Confidence is not readiness.** A row can be 98% payroll and still be blocked on a report, so the two are separate fields, shown separately.

### 5.5 Messages that arrive by themselves

`useIncomingMessages` polls every 2 seconds with a cursor. It refreshes the other queries **before** it notifies anyone, so the row is already up to date when the toast appears. Polling pauses while the tab is hidden and catches up afterwards. If the chat is already in view, there is no toast.

### 5.6 When things fail

| Failure | What happens |
| :--- | :--- |
| First load fails | Error panel with "Try again", and "Reset demo" if the stored data is damaged |
| A refresh fails | The current rows stay |
| An action fails | Toast with the server's message. The confirmation stays open |
| A message isn't sent | It stays in the chat with "Try again" and "Edit" |
| The client, account or row no longer exists | Moves to the default client or all accounts, or closes the drawer |

Reads are retried twice, and only for server errors.

## 6. Accessibility

| Area | What is done |
| :--- | :--- |
| **Keyboard** | Drawers, dialogs and ⌘K trap focus, close on Escape, and return focus to what opened them. Pickers, tabs and radios use arrow keys |
| **Rows** | Clicking anywhere on a table row opens it. The merchant name is also a real button, so it works without a mouse |
| **Hold to undo** | Works with Space or Enter. Reduced motion doesn't shorten the hold |
| **Accidental approval** | Cancel gets focus first in a confirmation, so Enter can't approve by mistake |
| **Announcements** | Toasts use a polite live region, chats are a `log`, and load failures and unsent messages are alerts |
| **Loading** | Placeholder bars are hidden from screen readers. Most regions announce a label instead, such as "Loading clients" |
| **Never colour alone** | Every status has text. Log icons have a hidden label |
| **Motion** | `prefers-reduced-motion` removes movement and keeps fades |

**Checked on 2026-12-15:** on the board, the table and the inspector, every visible control had a name. Opening a row from the keyboard moved focus into the drawer, and Escape returned it to the same row. No screen reader or automated audit has been run.

### Known gaps

| Gap | Effect | Fix |
| :--- | :--- | :--- |
| Primary green on white is 3.7:1, and muted text on cards is 4.4:1 | Below the 4.5:1 that WCAG AA asks of small text | Darken both tokens slightly |
| Many labels are 10–11 px | Hard to read for some people | Raise the minimum to 12 px |
| The page has no `h1` | Screen reader users lose the top of the outline | Make the client name or app name the `h1` |
| Text can't be selected outside chats | Accountants can't copy an amount or entry id | Remove `select-none` from `<html>` and apply it only to controls |
| The virtualized table doesn't state its full row count | A screen reader may report about 21 rows instead of 163 | Add `aria-rowcount` and `aria-rowindex` |
| Sounds can't be muted | Unwelcome in an office | Add a setting |

## 7. Performance

### Measured

Production build on localhost with Acme (163 rows), headless Chromium at 1440 × 1000, one run. A real network will be slower.

| | Result |
| :--- | :--- |
| Board visible | About 0.3 s |
| JavaScript, compressed | About 400 KB |
| CSS and fonts, compressed | About 72 KB |
| API data, compressed | About 13 KB |
| Table rows in the page | 21 of 163 |
| Layout shift on load, and on switching view | None recorded |
| Layout shift on switching client | 0.00002 |

### How

- **Loading.** The four feed queries start together. The server reads the URL first, so a return visit to the table never flashes the board.
- **Switching client.** The client list already holds each client's counts, so skeletons draw the right number of accounts and cards.
- **Caching.** Data stays fresh for 30 seconds, so returning to a client shows it at once.
- **Rendering.** The table draws only visible rows plus 10 either side, and the account strip only nearby cards. React Compiler handles memoization, so there are few manual `useMemo` calls.
- **Timers.** Every "5m ago" label shares one clock, which stops when none are showing.
- **Motion.** Mostly `transform`, `opacity` and `clip-path`, which don't affect layout.

### Keeping the layout still

- A skeleton uses the same size classes as the content it stands in for.
- Labels and counts that change have fixed widths.
- A recovered account keeps its place in the strip. Re-sorting would slide another Retry button under the pointer.
- Space for the scrollbar is always reserved.

### What to improve next

1. **Split the JavaScript.** Nothing is loaded on demand. The inspector, messenger, sync log and ⌘K palette could load on first use. This is the biggest gain available.
2. **Page the rows.** All of a client's rows arrive in one response. That is fine at 163 and worth changing in the thousands.
3. **Replace polling** with server-sent events once there is a real backend.
4. **Refetch less.** Refreshing everything after an action is simple and safe now, but costly with many open queries.

## 8. Trade-offs

| Chose | Over | Because |
| :--- | :--- | :--- |
| Query cache, URL and local state | A global store | Almost everything shared is server data |
| One actions context | Passing callbacks down | The old board took nine. The cost is that cards need a provider to render |
| Waiting for QuickBooks actions | Showing the result early | A wrong "cleared" costs more than a second's wait |
| Refetching everything after an action | Choosing what to refresh | A missed query would show stale books |
| Two views of the same rows | One configurable view | Deciding and scanning need different layouts |
| Constant objects | TypeScript `enum` | Values stay plain strings that match the API and stored data |
| Client rendering below the page | Server components for the feed | Nearly everything is interactive and changes often |

## 9. How it is checked

- `yarn typecheck`, plus `yarn oxlint` and `yarn oxfmt --check` on the app's folders.
- `yarn test:api`: 24 checks of the server rules behind these flows.
- **There are no automated UI tests in the repository.** The flows are tested by hand with the steps in the [README](../README.md#problems-solutions-and-how-to-test-them). Browser tests for the six demo scenarios should come next.
