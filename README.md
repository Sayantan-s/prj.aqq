# Aqqrue — Bank Feed Redesign & Interactive Architecture Demo

Frontend prototype for the [Aqqrue Bank Feed Case Study](./.docs/Aqqrue-Bank-Feed-Case-Study.pdf), designed both as a clickable end-to-end bookkeeping workflow and an educational visual guide showing **what Aqqrue does**, **what the accountant does**, and **where system/sync faults occur**.

> Live `aqqrue.com/demo` teardown & gap analysis: [AQQRUE_DEMO_ANALYSIS.md](./.docs/AQQRUE_DEMO_ANALYSIS.md)

## Running it

Requires Node.js 22.18 or later and Yarn 1.

```bash
yarn install
yarn dev        # http://localhost:3000
```

Demo state is created in `.data/bank-feed.json` on the first API call. Restore the original state with:

```bash
curl -X POST http://localhost:3000/api/demo/reset
```

Browse and try the API at http://localhost:3000/docs (needs internet access to load Scalar).

> API design, contracts and TanStack Query usage: [API_LLD.md](./.docs/API_LLD.md)
>
> Frontend design: requirements, components, state, accessibility and performance: [FRONTEND_LLD.md](./.docs/FRONTEND_LLD.md)

## Problems, solutions and how to test them

Each problem comes from the [brief](./.docs/Aqqrue-Bank-Feed-Case-Study.pdf). To test one, use **Acme Robotics Inc.**, the default client, in a desktop-width window.

Start each test from the original data: hold Ctrl and press R, then D, or run the reset command above and reload.

| #                                                         | Problem                                            | Test row                               |
| --------------------------------------------------------- | -------------------------------------------------- | -------------------------------------- |
| [1](#1-is-the-feed-complete)                              | Is the feed complete?                              | Chase Ink Visa, 40 of 42               |
| [2](#2-can-i-trust-and-change-the-suggestion)             | Can I trust and change the suggestion?             | Figma $120, Precision CNC Parts $2,400 |
| [3](#3-what-if-only-the-client-knows)                     | What if only the client knows?                     | Amazon Marketplace $86                 |
| [4](#4-did-my-approvals-clear-in-quickbooks)              | Did my approvals clear in QuickBooks?              | Ten Visa rows, including Datadog $320  |
| [5](#5-how-do-i-split-payroll-when-the-report-is-missing) | How do I split payroll when the report is missing? | Gusto Payroll $14,500                  |
| [6](#6-can-i-undo-a-mistake-after-posting)                | Can I undo a mistake after posting?                | Slack, Zoom, Staples, Adobe            |
| [7](#7-how-do-i-get-through-hundreds-of-routine-rows)     | How do I get through hundreds of routine rows?     | 154 routine rows                       |

### 1. Is the feed complete?

**Problem:** QuickBooks shows 42 Visa rows in For Review, but only 40 reached Aqqrue. How does the accountant notice, and retry without losing work?

**Solution**

- Each account card compares QuickBooks' count with Aqqrue's and shows when it was last checked.
- An incomplete pull, "In sync" and "No new rows" each look different, and incomplete accounts come first.
- Retry adds only the missing rows. Edits already made are kept.

**Test**

1. Click **All Rules**, then **Spot-check** on Figma. Change the memo and close the drawer.
2. On the **Chase Ink Visa** card (40/42), click **Retry (Keep Edits)**.
3. The card reaches 42/42, and Figma still has your memo.
4. Scroll the account cards right to see "No new rows" on **Amex Business Gold**.

### 2. Can I trust and change the suggestion?

**Problem:** A $120 software charge is routine. A $2,400 withdrawal may already have a bill payment in QuickBooks. Show what Aqqrue proposes and why, and let the accountant change it.

**Solution**

- The drawer shows the proposal, the reason and the confidence. Every field can be edited.
- With two plausible matches, Aqqrue doesn't choose. It lists the evidence for each, and approval stays off until one is picked.
- Creating an expense when a payment already exists shows a double-count warning.
- Before approval, the drawer says exactly what will happen in QuickBooks.

**Test**

1. Click **All Rules**, then **Spot-check** on Figma. Change the category: the "Before You Approve" text follows. Click **Approve & Sync to QuickBooks**.
2. In **Needs Judgment**, open **Precision CNC Parts**. Approval is off.
3. Click **Create Expense** to see the warning, then go back to **Match QBO**.
4. Pick **Bill Payment #104** and approve. The row links to that payment, and no new entry is created.

### 3. What if only the client knows?

**Problem:** An $86 Amazon charge could be office supplies or personal. Ask the client, keep working, and come back when they reply.

**Solution**

- The question is drafted from the transaction and sent in a chat tied to that row.
- The row moves to **Waiting on Client**, and nothing else is blocked.
- A reply brings a notification and moves the row to **Ready to Resume**.
- The question, the reply and a suggested category are shown together. The accountant still approves.

**Test**

1. In **Needs Judgment**, click **Ask Client** on **Amazon Marketplace** and send the question.
2. Close the chat and work on another row.
3. Within about ten seconds, Maya replies and the card moves to **Ready to Resume**.
4. Open it to check the reply and the category, then approve.

### 4. Did my approvals clear in QuickBooks?

**Problem:** Ten rows are approved and nine clear. The tenth's entry was created, but its bank row wasn't matched. Show the difference, and finish without creating the entry again.

**Solution**

- A row counts as cleared only when its entry exists and its bank row is matched.
- The result reads "9 cleared · 1 QBO match pending", and the tenth row becomes a fault card.
- **Finish Matching** reuses the existing entry. A pending row can't be approved again.
- If QuickBooks never confirmed the result, **Re-check QBO** asks again without reposting.

**Test**

1. Click the **Chase Ink Visa** card, then **Approve 10 & Sync**, and confirm.
2. Find Datadog in **P0 · Sync & QBO Faults** and note its entry number.
3. Click **Finish Matching** and confirm.
4. Open **QBO Sync Log**. Datadog is under Categorized with the same entry number.
5. For the unconfirmed case, click the Visa card again to clear the filter, then **Re-check QBO** on Snowflake Cloud.

### 5. How do I split payroll when the report is missing?

**Problem:** The bank shows one payroll total. The breakdown is in the provider's report, which isn't there yet. Aqqrue can be sure it's payroll and still not be able to finish.

**Solution**

- Confidence and readiness are shown separately: "99% conf" next to "Blocked: No CSV".
- The drawer names the missing report and shows the firm's saved payroll steps.
- Once the report is added, those steps fill in the split lines for review.
- The lines can be edited, and approval stays off until they add up to the bank amount.

**Test**

1. In **Needs Judgment**, open **Gusto Payroll**. Approval is off.
2. Click **Mock Upload Payroll CSV**. Three lines appear, totalling $14,500.
3. Lower one amount. Approval turns off.
4. Click **Fix Last Line** and approve.

### 6. Can I undo a mistake after posting?

**Problem:** Would you offer undo after posting, and what must be confirmed before calling it undone?

**Solution**

- Undo reads the QuickBooks entry first, and says "undone" only once QuickBooks confirms it.
- It stops if the entry is reconciled or its period is closed, and offers a separate correction to approve.
- If someone edited the entry in QuickBooks, it shows both versions and asks which to keep.

**Test**

1. Click **Review & Undo** in the "4 Cleared in QBO" bar at the bottom.
2. Press and hold **Hold to Undo** on each row: Slack is undone, Zoom was edited, Staples is reconciled, and Adobe is in a closed period.
3. Click a stopped row's reason to see what you can do next.

### 7. How do I get through hundreds of routine rows?

**Problem:** One client has 10 complicated rows, another has 500 routine ones. Where does bulk review help, and what needs individual attention?

**Solution**

- Routine rows stay off the board, grouped by merchant, so the board holds only exceptions.
- The accountant can check one row per merchant, apply a change to the whole group, and approve in bulk.
- Bulk approval first shows the total, the categories and the lowest confidence.
- Nothing posts without approval, however confident Aqqrue is.

**Test**

1. Click **All Rules**, then **Spot-check** on Notion.
2. Change the memo and click **Apply to all 27**.
3. Close the drawer and click **Approve 27** on Notion. Review the summary, then confirm.

## Design decisions

### Why CSV uploads?

The brief asks for the screens, with QuickBooks, AI and documents simulated. Two problems still need something to arrive partway through, so the local API supplies it:

- **Missing feed rows:** the two Visa rows that didn't come through are held back. **Retry** adds them after a short delay, and skips any row already there, so edits are safe.
- **Payroll report:** **Mock Upload Payroll CSV** doesn't open a file picker. It attaches a sample report and fills in wages, taxes and benefits that add up to the bank amount.

Both are saved by the API, so the result survives a reload like real data would.

### Why a Kanban-style board?

- A bank feed is a list of rows, but the accountant's question is "what needs me next?" The columns answer it: **faults**, **ready to resume**, **needs judgment** and **waiting on client**.
- Cards move by themselves when something changes, such as a client reply. They aren't dragged, because a row's state depends on facts, not on where someone puts it.
- Routine rows stay off the board, so a few exceptions aren't buried under hundreds of normal charges.
- For scanning, searching and selecting many rows, the **Feed Table** shows the same data.

### Why a messenger?

- A question belongs to one transaction, so each conversation is tied to its row. The answer never has to be matched up by hand, as it would from email.
- It floats over the page, so the accountant can ask and carry on working.
- One inbox covers every client, so a reply from one is seen while working on another. **Review** goes straight to the row.

### Why a sync log for each client?

- Each client has its own QuickBooks books, so "did everything clear?" only makes sense one client at a time. Mixing clients would hide the answer.
- It shows For Review, Categorized and stuck rows side by side, with a dated history of pulls, approvals, matches and undos.
- The accountant can check what happened to a client's books after a notification has gone.

### Why a searchable client switcher?

- A firm can have dozens of clients, and a plain dropdown gets slow to scan. Press **⌘K** or **Ctrl K** and type part of a name.
- It also finds clients by problem: try "sync fault", "match" or "reply".
- Clients are grouped by urgency, with the reason beside each name, so it also shows who to work on next.

### Why remember where you were?

- Accountants get interrupted and return hours later. Opening the app brings back the last client, view and account, for up to 30 days.
- The place is in the URL too, so it can be bookmarked, and the Back button works.
- The open row, search and table tab start fresh. Returning to a half-filtered list could make rows look missing.

### Why do notifications have sound?

QuickBooks actions take a second or two, and a client's reply can arrive at any time. Sound tells the accountant what happened while they look at something else. There are three sounds, so each can be recognised without reading:

| Sound | Meaning | Plays when |
| --- | --- | --- |
| **Two rising notes** | It worked | Retry or pull finishes, even with no new rows<br>Approved rows clear in QuickBooks<br>Finish Match or Re-check confirms a row<br>A payroll report is attached<br>A correction is posted, or the QuickBooks version is kept<br>An edit is applied to every row from a merchant |
| **Two falling knocks** | It needs you | An approved row is in QuickBooks but its bank row didn't match<br>Undo is stopped because the entry is locked or was edited in QuickBooks<br>The entry changed again before its QuickBooks version could be kept<br>Any action or save fails, such as a retry |
| **A bell** | Something changed | A client replies<br>QuickBooks confirms an undo<br>The demo is reset |

**What stays silent**

- Clicks, typing, saved edits, and sending a message. The screen already shows these.
- A reply to the chat that is open, or any reply while the inbox is open.
- A stopped undo when that row's drawer is open, because the reason is shown there.
- A message that fails to send. The chat marks it "Not sent".

**Rules**

- **One sound at a time.** If several notifications arrive together, only the most important plays: errors, then successes, then the bell. Approving ten rows makes one sound, not ten.
- **Never sound alone.** Each of these notifications also has an icon and text, and screen readers announce it without interrupting.
- **Problems wait.** A failed match stays on screen until it's dismissed, in case the sound was missed.

There is no mute button yet. A real version should have one, because accountants often share an office.

## Automated checks

```bash
yarn test:api
```

This builds the app and checks the server rules behind these flows against temporary data. The screens themselves are tested by hand with the steps above.
