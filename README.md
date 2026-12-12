# Aqqrue — Bank Feed Redesign & Interactive Architecture Demo

An interactive React + TypeScript + Tailwind CSS frontend prototype for the [Aqqrue Bank Feed Case Study](./.docs/Aqqrue-Bank-Feed-Case-Study.pdf), designed both as a clickable end-to-end bookkeeping workflow and an educational visual guide showing **what Aqqrue does**, **what the accountant does**, and **where system/sync faults occur**.

> Deep-dive domain & architecture reference: [DOMAIN_AND_ARCHITECTURE_GUIDE.md](./.docs/DOMAIN_AND_ARCHITECTURE_GUIDE.md)
> Live `aqqrue.com/demo` teardown & gap analysis: [AQQRUE_DEMO_ANALYSIS.md](./.docs/AQQRUE_DEMO_ANALYSIS.md)

---

## Running Locally

```bash
npm install
npm run dev
```

Open **`http://localhost:5173/`** in your browser.

To type-check and build for production:

```bash
npm run build
```

---

## What You Can Test in the Clickable Demo

All QuickBooks Online syncs, AI proposals, document parsing, and client replies are simulated in frontend state ([`src/mockData.ts`](./src/mockData.ts) and [`src/App.tsx`](./src/App.tsx)).

1. **Multi-Account Sync & Pull Discrepancy (`Checking`, `Visa`, `Amex`)**
   - `Chase Ink Visa` starts with **`40/42`** pulled (`2` missing in QBO `For Review`).
   - Edit `$120 Figma`, then click **Retry Missing 2 Rows** — the `2` missing rows (`Linear $96`, `OpenAI $200`) merge in **without overwriting your edits**.
2. **Confidence vs. Readiness & Accounting Edits**
   - **`$120 Figma`:** Routine `Ready` (`98%` confidence) — edit category/memo and preview what will post to QBO.
   - **`$2,400 Precision CNC Parts`:** Ambiguous `Needs Choice` (`68%` confidence) — compare 2 existing QBO Bill Payments (`#104` vs `#109`) with a double-counting disclaimer if switched to Create.
   - **`$86 Amazon`:** `Needs Info` (`42%` confidence) — send a client question (parks in **Waiting**), keep working on other rows, then click **Simulate Client Reply** to resume and approve.
   - **`$14,500 Gusto Payroll`:** **`99%` AI confidence, yet Blocked** (`Missing Report`). View the firm's saved **"Biweekly Gusto Payroll Split"** task, click **Mock Upload Payroll Report (CSV)**, and adjust split lines with live `$0.00` balance validation.
3. **Batch Approval, Partial QBO Sync Fault & Recovery**
   - Click **Approve 10 Selected & Sync to QuickBooks** in the footer bar.
   - **9 rows** clear to `Categorized` in QBO; the **10th row (`Datadog $320`)** simulates a partial failure (`QBO-EXP-#8831` created, bank-feed match pending).
   - Click **Finish Matching in QBO (No Duplicate)** to complete only the match step.
   - Click **Undo Post in QBO** on any cleared row to see confirmed two-step QBO unmatch + voiding.
4. **Role Highlights & Live QBO Mirror**
   - Toggle **Highlights & Fault Disclaimers** in the header to show/hide inline ownership badges and fault disclaimers.
   - Open **Live QBO Mirror & Fault Map** to inspect QBO's `For Review` vs `Categorized` state alongside a real-time sync audit log.
   - Switch clients to **Northstar Logistics LLC** to see the **500-row high-volume** bulk workflow vs. **Acme Robotics Inc.**'s complex rows.

---

## Project Structure

- [`src/App.tsx`](./src/App.tsx) — Main queue workspace, bulk approval, simulated QBO sync & recovery state machine
- [`src/types.ts`](./src/types.ts) — TypeScript models for accounts, transactions, match candidates, splits, tasks, and sync logs
- [`src/mockData.ts`](./src/mockData.ts) — Simulated client profiles, accounts, Visa `40/42` recovery rows, and sample transactions
- [`src/components/SyncHeader.tsx`](./src/components/SyncHeader.tsx) — Client switcher, per-account sync health cards, and pull-discrepancy disclaimer
- [`src/components/WalkthroughBanner.tsx`](./src/components/WalkthroughBanner.tsx) — Interactive 5-step tour jumping directly to each case-study scenario
- [`src/components/TransactionRow.tsx`](./src/components/TransactionRow.tsx) — Queue item displaying AI confidence separately from readiness
- [`src/components/InspectorPanel.tsx`](./src/components/InspectorPanel.tsx) — Transaction editor, match picker, client Q&A thread, payroll split validator, partial recovery, and undo
- [`src/components/RoleBadge.tsx`](./src/components/RoleBadge.tsx) — Color-coded responsibility badges and fault disclaimer callout boxes
- [`src/components/QboMirrorModal.tsx`](./src/components/QboMirrorModal.tsx) — Live QBO `For Review` / `Categorized` mirror, fault ownership matrix, and chronological sync log
