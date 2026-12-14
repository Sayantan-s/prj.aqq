# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## What this is

A prototype answering the Aqqrue bank feed case study: one page on a small local API, with every external system simulated. Read these before designing or building features:

- `.docs/Aqqrue-Bank-Feed-Case-Study.pdf`: the brief, and the source of truth for requirements
- `.docs/AQQRUE_DEMO_ANALYSIS.md`: teardown of Aqqrue's live demo (its layout and vocabulary) and the UX gaps this prototype should fill; screenshots are in `.docs/demo-screenshots/`

## Commands

Use Yarn 1 (`yarn.lock` is the only lockfile).

```bash
yarn dev            # dev server (Turbopack)
yarn build
yarn lint           # oxlint (not ESLint); yarn lint:fix to autofix
yarn format         # oxfmt (not Prettier), also sorts Tailwind classes; yarn format:check to verify
yarn typecheck
yarn codegen        # regenerate the API client; run after changing contracts, operations or routes
yarn test:api       # production build, then API checks against a temporary server and state file
```

The API checks in `scripts/api-acceptance.ts` are the only tests. To run one after a build: `yarn tsx --test-name-pattern="payroll" scripts/api-acceptance.ts`.

`yarn lint` and `yarn format:check` currently fail, only because of installed beUI source (`src/components/motion/`, its helpers in `src/lib/`) plus formatting in `globals.css` and `layout.tsx`. `src/components/bank-feed/` is clean; keep it that way, and pass paths to check or format just your files (`yarn oxlint src/components/bank-feed`, `yarn oxfmt --check <files>`).

## API

Full design: `.docs/API_LLD.md`. The UI runs on it; nothing in the browser holds its own copy of the data.

- `src/lib/bank-feed/contracts.ts` and `operations.ts` (Zod) are the single source. Routes in `src/app/api` bind to them through `handleApi` (`src/server/http.ts`), which validates both directions and builds the `{ success, data, error, requestId }` envelope.
- `yarn codegen` generates `src/lib/api/openapi.json` and `src/lib/api/generated/`. Never edit those. `/docs` renders the spec with Scalar. App code imports from `@/lib/api`.
- Business rules live in `src/server/bank-feed/service.ts`. State is one JSON file, `.data/bank-feed.json`, reached only through `store.ts`, whose writes are serialized within a single process. On Vercel it goes in the temp folder instead, because the project folder is read-only: each instance has its own copy and loses it when it stops. Locally, state survives reloads and restarts; `curl -X POST localhost:3000/api/demo/reset` restores it. After changing the stored shape or the seed, bump `SCHEMA_VERSION` in `seed.ts`, which reseeds everyone's file.
- Client replies arrive by themselves a few seconds after a question. There is no timer: they are stored with a due time and delivered by the next read. `useIncomingMessages` polls for them and reports who is typing.

## Architecture

**State.** `src/app/page.tsx` renders `BankFeedWorkspace`, which reads the active client through `use-bank-feed.ts` and owns every action. The views (`AccountStrip`, `KanbanBoard`, `FeedTable`, `InspectorDrawer`, `SyncLogDrawer`) take data and callbacks as props and keep only local UI state. `FeedRow` (`types.ts`) is an API transaction plus what the screen needs. Edits go through `use-row-edits.ts`, which shows them at once and saves one `PATCH` at a time per row; wait for it before approving. Every finished mutation refetches all queries.

**Place.** Only the client, view and account are remembered. They live in the URL, not in `useState`: read `place` and change it with `go` (`use-place.ts`). `src/proxy.ts` redirects the bare address to the last place, kept in a cookie. The open row, chat, sync log, table tab and search are ordinary state in `BankFeedWorkspace` and start fresh on every visit.

**Confirmations.** Inside a Kanban column, and for the bulk approval above the board, anything that saves to the server asks first through `ConfirmAction.tsx`, which shows what will happen and stays open if it fails. Opening the drawer, a chat or the table does not ask.

**Messenger** (`src/components/messenger/`) is a floating inbox across all clients. One conversation is one transaction's thread. It is built from beUI's message components in `src/components/agents/`.

**Loading.** Skeletons (`skeletons.tsx` next to each feature, built from `Skeleton.tsx`) must match the loaded size exactly and use the client's `stats` for how many to draw. Labels and counts that change have fixed widths, the account strip's header row always renders, and a recovered account keeps its place until the client changes. Keep it that way: content that resizes moves buttons under the pointer.

**`readiness` is the state machine.** `readiness` (`src/lib/bank-feed/contracts.ts`) decides where a row appears and what can be done to it; `aiConfidence` is separate and display-only. The main path is:

- `needs_choice`, `missing_document` or `waiting_on_client` → `client_replied` lead to `ready`, or are approved directly once complete (`canApproveNow` in `InspectorDrawer`)
- approval → `syncing_to_qbo` → `cleared_in_qbo`, or `partial_qbo_match_pending` when the row has `faultTriggerOnApprove`
- a partial row recovers through "finish matching" or, when `qboCheckStatus` is `unconfirmed_timeout`, "re-check"; both reuse the existing `qboEntryId`
- undo → `undoing_qbo` → `ready`, or back to `cleared_in_qbo` with `undoBlock` set when QuickBooks has locked or changed the entry (`findUndoBlock` in `service.ts`, `UndoPanel.tsx`)

Each view groups rows by `readiness` independently, so adding or changing a state means updating the Kanban columns, the `FeedTable` tabs and `renderReadinessPill`, the `InspectorDrawer` sections, the client-switcher priorities in `BankFeedWorkspace`, and the counts in `service.ts`.

**Seed data** (`src/server/bank-feed/seed-data.ts`, typed by `seed-types.ts`) is assembled, not listed. `ACCOUNT_BLUEPRINTS` sets each account's QuickBooks and pulled counts, `EXPLICIT_TRANSACTIONS` holds the scenario rows, and generated routine rows fill each account up to its `pulledCount`. `MISSING_SYNC_ROWS`, keyed `clientId:accountId`, supplies the rows a pull retry recovers. Account ids are unique only within a client. Some transaction ids (such as `tx-amazon-86`, `tx-figma-120`, `tx-gusto-14500`) are hardcoded in components and tests, so search before renaming one.

**UI primitives** in `src/components/motion/` are beUI source installed through the `@beui` registry in `components.json`, along with `src/lib/hooks/`, `src/lib/sounds/` and helpers such as `layers.ts` and `ease.ts`. Reuse these before writing new controls, and check for local changes before reinstalling one, since that overwrites the file. Already changed locally: `command-palette.tsx` (`loading`), `radio.tsx` (`label` and `description` take any content) and `table/` (`skeleton` per column).

## Stack details that affect how you write code

- **Cache Components** (`cacheComponents` and `partialPrefetching` in `next.config.ts`): data fetching is dynamic by default and cached only through `"use cache"`. The `runtime` route segment config is unsupported. Navigating away hides a route with React `<Activity>` instead of unmounting it, so component state survives while effects are cleaned up and re-run.
- **React Compiler** is on (`reactCompiler`), so manual `useMemo`/`useCallback` is rarely needed.
- **Tailwind v4** runs through a Turbopack loader rule in `next.config.ts`. There is no PostCSS or `tailwind.config` file; theme tokens live in `src/app/globals.css`. Dark mode is driven by a `.dark` class, not the OS setting, and nothing applies that class yet.
- Import alias: `@/*` maps to `src/*`.

## Vendored skills

`.agents/skills/` holds third-party skills pinned by `skills-lock.json` (Next.js and React practices, beUI, and animation, gesture and UI-polish guidance). `.claude/skills/` symlinks to them so Claude Code can load them; when adding a skill, add a link there too. Where they disagree with the docs in `node_modules/next/dist/docs/`, follow the docs.

## Domain rules from the brief

- QuickBooks, AI, document/task processing, and client communication are all mocked; the real backend owns integrations and accounting logic. Don't build real integrations.
- Nothing is written to QuickBooks without the accountant's approval, and they must see what will happen before approving.
- **Confidence is not readiness.** Aqqrue can be sure a withdrawal is payroll and still be blocked on a missing report. Model and display them separately.
- **Posting has two steps**: the entry is created in QuickBooks, then the bank-feed row is matched to it and moves to Categorized. The first can succeed without the second; recovery finishes the match and must never create the entry again.
- **Undo checks QuickBooks first.** Never undo a reconciled, closed-period or already corrected entry, and never discard edits made in QuickBooks unless the accountant saw that exact version. Fixing a locked entry is a separate correction that is drafted, approved, dated in an open period, and never touches the bank account.
- **Sync status is per account** and compares QuickBooks' For Review count with the rows imported. Retrying an incomplete pull must keep work already started.
- Split lines must add up to the bank amount.
- Rows waiting on the client or a document must not block work on other rows, and must be easy to find and resume once the answer arrives.

Scenarios the demo must include: Visa pull of 40 out of 42 rows; editable $120 software expense; $2,400 withdrawal matched to an existing bill payment; $86 Amazon charge needing a client question and simulated reply; ten approvals where nine clear and one is created but unmatched; payroll split that starts with its report missing.
