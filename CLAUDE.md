# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## What this is

A frontend-only prototype answering the Aqqrue bank feed case study. `src/app` is still the untouched create-next-app boilerplate; the product has not been built yet. Read these before designing or building features:

- `.docs/Aqqrue-Bank-Feed-Case-Study.pdf`: the brief, and the source of truth for requirements
- `.docs/AQQRUE_DEMO_ANALYSIS.md`: teardown of Aqqrue's live demo (its layout and vocabulary) and the UX gaps this prototype should fill; screenshots are in `.docs/demo-screenshots/`

## Commands

Use Yarn 1 (`yarn.lock` is the only lockfile).

```bash
yarn dev            # dev server (Turbopack)
yarn build
yarn lint           # oxlint (not ESLint); yarn lint:fix to autofix
yarn format         # oxfmt (not Prettier), also sorts Tailwind classes; yarn format:check to verify
yarn tsc --noEmit   # type check; there is no script for it
```

No test runner is configured.

## Stack details that affect how you write code

- **Cache Components** (`cacheComponents` and `partialPrefetching` in `next.config.ts`): data fetching is dynamic by default and cached only through `"use cache"`. The `runtime` route segment config is unsupported. Navigating away hides a route with React `<Activity>` instead of unmounting it, so component state survives while effects are cleaned up and re-run.
- **React Compiler** is on (`reactCompiler`), so manual `useMemo`/`useCallback` is rarely needed.
- **Tailwind v4** runs through a Turbopack loader rule in `next.config.ts`. There is no PostCSS or `tailwind.config` file; theme tokens live in `@theme` in `src/app/globals.css`.
- Import alias: `@/*` maps to `src/*`.

## Vendored skills

`.agents/skills/` holds third-party skills pinned by `skills-lock.json` (Next.js, React, and composition practices, plus beUI components). `.claude/skills/` symlinks to them so Claude Code can load them; when adding a skill, add a link there too. Where they disagree with the docs in `node_modules/next/dist/docs/`, follow the docs.

## Domain rules from the brief

- QuickBooks, AI, document/task processing, and client communication are all mocked; the real backend owns integrations and accounting logic. Don't build real integrations.
- Nothing is written to QuickBooks without the accountant's approval, and they must see what will happen before approving.
- **Confidence is not readiness.** Aqqrue can be sure a withdrawal is payroll and still be blocked on a missing report. Model and display them separately.
- **Posting has two steps**: the entry is created in QuickBooks, then the bank-feed row is matched to it and moves to Categorized. The first can succeed without the second; recovery finishes the match and must never create the entry again.
- **Sync status is per account** and compares QuickBooks' For Review count with the rows imported. Retrying an incomplete pull must keep work already started.
- Split lines must add up to the bank amount.
- Rows waiting on the client or a document must not block work on other rows, and must be easy to find and resume once the answer arrives.

Scenarios the demo must include: Visa pull of 40 out of 42 rows; editable $120 software expense; $2,400 withdrawal matched to an existing bill payment; $86 Amazon charge needing a client question and simulated reply; ten approvals where nine clear and one is created but unmatched; payroll split that starts with its report missing.
