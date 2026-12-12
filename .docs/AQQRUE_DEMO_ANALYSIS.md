# Aqqrue Live Demo (`aqqrue.com/demo`) — Visual Breakdown & Gap Analysis

> An analysis of the 20-step guided product tour at `https://aqqrue.com/demo` (powered by Navattic), how its UX/architecture works, and how it maps directly to our [Bank Feed Case Study](./Aqqrue-Bank-Feed-Case-Study.pdf).

---

## 1. Executive Summary: What `aqqrue.com/demo` Actually Is

The live website demo walks through **Aqqrue's "Cleanups + Playbooks" workflow** on a sample client (*Avondale CPA · QuickBooks Online*). It showcases the sunny-day AI experience:
1. Connect **QuickBooks Online** + **SharePoint** (documents).
2. Run a diagnostic to find historical errors in the books.
3. Review findings in a split-screen **Table (Left) + AI Agent (Right)** workspace.
4. Execute fixes across parallel AI agents while pausing for human choices.
5. Save those fixes as repeatable **Playbook Tasks** for future months.

**Why this matters for our Bank Feed Case Study:**
The website demo shows Aqqrue's **design language and core primitives** (`Review | Ready | Posted` tabs, `MATCH` column, human-in-the-loop prompts, `Task Checklist` playbooks), **while exposing the exact UX gap our case study asks us to solve**—specifically around **QuickBooks sync visibility**, **confidence vs. readiness**, **async client follow-up**, and **partial-sync recovery**.

---

## 2. Step-by-Step Visual Walkthrough of `aqqrue.com/demo`

### Phase 1: Workflow Selection & System Connections (Steps 1–4)
- **Step 2 (`step_02.png`):** *"What would you like to accomplish today?"* — Three main modes: **Cleanups**, **Client intake**, and **Work on a client**.
- **Step 4 (`step_04.png`):** Setup screen connecting two data sources:
  - **QuickBooks Online** (the accounting ledger)
  - **SharePoint** (external client documents like payroll reports, bank statements, and invoices)

![Workflow Picker](./demo-screenshots/step_02.png)
![QuickBooks and SharePoint Setup](./demo-screenshots/step_04.png)

---

### Phase 2: Book Diagnostic & Split-Pane Review (Steps 5–8)
- **Step 6 (`step_06.png`):** After analyzing QuickBooks + SharePoint, Aqqrue opens a **Cleanup Assessment** on the left (11 prioritized issues: `Critical`, `High`, `Medium`) paired with an **AI chat panel** on the right.
  - Notice issues directly tied to our problem statement:
    - *Apple Pay transactions coded as software expense, but nature is actually unknown* (missing client context)
    - *Tips in payroll don't match what's in Square reports* (payroll breakdown mismatch)
    - *Duplicate journal entries detected* (double-counting risk)
- **Step 8 (`step_08.png`):** Clicking a finding opens the **`Sales Transactions`** table (`Showing: 1-22 of 22 transactions`):
  - **Status tabs at top-left:** `Review 0 | Ready 0` (and later `Posted 61`)
  - **Grid columns:** `DATE | DESCRIPTION | CUSTOMER | AMOUNT | ACCOUNT | TYPE | MATCH`
  - **Key design principle:** Aqqrue isolates exceptions for review **without mutating QuickBooks yet**.

![Cleanup Assessment](./demo-screenshots/step_06.png)
![Sales Transactions Exception Table](./demo-screenshots/step_08.png)

---

### Phase 3: Cleanup Plan & Action Types (Steps 9–11)
- **Step 10 (`step_10.png`):** The assessment converts into an executable **Cleanup Plan** with estimated effort (`10–25 mins`) and explicit **Action Types**:
  - `Auto-fix` (routine, deterministic fixes)
  - `Review required` (e.g., *Reconcile payroll tips*, *Review and void duplicate bill payments*)
  - `Client input` (Row #6: *Reclass Apple Pay to Ask my Accountant and draft a client email*)

![Cleanup Plan](./demo-screenshots/step_10.png)

---

### Phase 4: Parallel AI Agents + Human-in-the-Loop Judgment (Steps 12–16)
- **Steps 12–14:** Aqqrue launches separate tabs/agents in parallel (Revenue double-counting, Payroll tip reconciliation against Square reports, Vendor master deduplication).
- **Step 15 (`step_15.png`):** When multiple valid outcomes exist, Aqqrue pauses and presents a structured decision card (*"Which vendor name should be kept for the City Gas duplicate group?"*) with ranked options plus free-text/file fallback.
- **Step 16 (`step_16.png`):** Once approved/executed, the table updates to `Posted 61` and QuickBooks reflects the updated transactions.

![Human-in-the-loop Choice](./demo-screenshots/step_15.png)
![Posted Transactions](./demo-screenshots/step_16.png)

---

### Phase 5: From One-Off Fixes to Saved "Tasks" & Playbooks (Steps 17–19)
- **Step 18 (`step_18.png`):** The Aqqrue Home screen (*"Back to the books, Sammy"*) features:
  - Quick action chips: **`Bank Classification`**, **`QBO balance isn't matching bank balance`**, **`QBO Class Update`**
  - Prompt bar supporting `@` account references (`@1010-Chase Checking`), `Attach`, `References`, and `Documents`
  - **`Task Checklist`** with `▶ Run` buttons, including:
    - *Create monthly payroll journal entry from ADP export*
    - *Process monthly operating bank statement*
    - *Process monthly Ramp card charges*
    - *Create daily Square sales journal entries from orders file*
- **Step 19 (`step_19.png`):** Clicking any Task opens a structured **Playbook Editor** defining `Purpose`, `Source file` (exact CSV/PDF fields expected), and `Required posting pattern` (Debit/Credit account mapping).

![Home and Task Checklist](./demo-screenshots/step_18.png)
![Playbook SOP Editor](./demo-screenshots/step_19.png)

---

## 3. UI & Architecture Mapping: `aqqrue.com/demo` vs. Our Bank Feed Case Study

| Dimension | What Exists in `aqqrue.com/demo` | What Is Missing / Unclear (What Our Case Study Solves) |
| :--- | :--- | :--- |
| **QBO Sync Indicator** | A single tiny top-right pill: `● Synced 23h ago` (`step_06`) or `● Sync now 1d ago` (`step_18`). | Does **not** show per-account health (`Checking`, `Visa`, `Amex`), whether a pull dropped rows (`40/42`), when `No new rows` was confirmed, or whether an approved item actually cleared QBO `For Review` → `Categorized` (`9/10` cleared, `1` match pending). |
| **Transaction Grid & States** | `Review \| Ready \| Posted` pills + `DATE`, `DESCRIPTION`, `AMOUNT`, `ACCOUNT`, `TYPE`, `MATCH` columns (`step_08`, `step_16`). | Does **not** distinguish **AI Confidence** (`99% Payroll`) from **Readiness** (`Blocked: Missing Report`), nor show a pre-approval preview of what will happen in QBO (`Create` vs. `Match`). |
| **Ambiguous Matches** | Structured multiple-choice prompt in chat (`step_15` duplicate vendor decision). | In Bank Feed, matching a `$2,400` withdrawal to `Bill Payment #104` vs `#109` must happen inline with exact QBO dates, memos, and double-counting warnings. |
| **Client Follow-Up** | Cleanup Plan mentions *"draft a client email"* (`step_10`, Row #6). | Does **not** show the async loop: parking `$86 Amazon` in `Waiting on Client`, continuing other rows, receiving the client reply, and resuming cleanly. |
| **Saved Payroll Tasks** | `Task Checklist` + plain-English `Playbook Editor` (`step_18`, `step_19`). | Directly explains the PDF's payroll requirement! In Bank Feed, a `$14,500` withdrawal must link to the saved payroll task, block when the source file is missing, and validate `SUM(split lines) == bank amount` once uploaded. |
| **Partial Failure & Undo** | Assumes sunny-day execution (`Posted 61` in `step_16`). | Real QBO syncs can create an entry (`#8831`) while failing the bank-feed match step. Needs **"Finish Matching (No Duplicate)"** recovery and a **confirmed Post-Sync Undo** flow. |

---

## 4. Key Takeaways for Designing the Bank Feed Experience

1. **Same Mental Model, Deeper Operational Truth:** `aqqrue.com/demo` establishes Aqqrue's core identity — *left-hand structured ledger/queue + right-hand context/AI reasoning + firm-saved playbooks*.
2. **Replace the Single `Synced` Pill with Per-Account Sync Telemetry:** Because QBO's public API doesn't expose pending `For Review` rows, accountants need exact per-card counts (`QBO: 42 | Aqqrue: 40`), non-destructive retries, and two-step post verification (`Entry Created ✓` → `Bank Row Cleared ✓`).
3. **Never Confuse Confidence with Readiness:** Even when Aqqrue is 99% sure a transaction matches a saved Task (like Payroll), missing external evidence (the Payroll Report) must clearly block posting until provided.
