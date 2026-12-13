# Approve, Undo and Correct

What happens between Aqqrue and QuickBooks once an accountant approves a row, and how they take it back.

| Scenario | Section |
| --- | --- |
| Ten rows are approved. Nine clear; the tenth's entry was created, but its bank row wasn't matched. | [1](#1-approve-and-check-what-happened) |
| A posted expense was wrong. Since then its period was closed, or a colleague edited it in QuickBooks. | [2](#2-undo), [3](#3-correct-a-locked-entry) |

One rule runs through all of it: **QuickBooks decides what is true.** Aqqrue reports what QuickBooks confirmed, finishes what is half done, and never posts an entry twice.

```text
              ┌─ matched ──────▶ Cleared ──▶ Hold to Undo ─┬─ undone ──▶ Ready
Approve ──▶ entry created         ▲                        └─ stopped ──▶ correct, or keep their version
              └─ not matched ──▶ Match pending
                                  └─ Finish Matching (same entry)
```

---

## 1. Approve and check what happened

### Why a row can get stuck

Posting has two steps:

1. Create the entry in QuickBooks.
2. Match the bank-feed row to it, which moves the row from For Review to Categorized.

The first can work without the second. Approving the row again would look like a fix, but it would create a second entry and count the expense twice.

### How the accountant spots the difference

Success is counted only after both steps, so the result reads "9 cleared · 1 QBO match pending", never "10 approved".

| Where | Nine cleared rows | The tenth, Datadog |
| --- | --- | --- |
| Toast | "9 cleared" | "1 QBO match pending", with the entry number. Stays until dismissed |
| Kanban | In the "Cleared in QBO" bar | A "Match Failed" card in **P0 · Sync & QBO Faults** |
| Feed table, Synced / Faults tab | "Cleared in QBO" | Highlighted row, "Partial: Match Pending" |
| QBO Sync Log | Listed under Categorized | Listed under "Stuck Between API & Feed" |

### How they finish it

**Finish Matching**, on the card or in the drawer, links the bank row to the entry that already exists. The entry number is the same before and after.

Four things stop a second entry:

- **The drawer has no approve button** for a pending row, and its editors are hidden.
- **The API refuses to approve it again** (`409 INVALID_STATE`), even if two approvals arrive at once.
- **Finishing can't create anything.** It only uses the saved `qboEntryId`.
- **Approval checks every row first.** If one row isn't ready, nothing is posted, so a refused request never leaves half a batch behind.

### When QuickBooks doesn't answer

Sometimes the entry was sent but the check on it timed out, so Aqqrue doesn't know whether the row cleared. That is a different problem with a different button:

| `qboCheckStatus` | What is known | Action |
| --- | --- | --- |
| `match_failed` | The entry exists; the row isn't matched | **Finish Matching** |
| `unconfirmed_timeout` | The entry was sent; the result is unknown | **Re-check QBO** |

Each action refuses rows in the other state. Neither creates an entry.

---

## 2. Undo

Aqqrue re-reads the QuickBooks entry before every undo. It then finishes the undo, or stops and says why.

| QuickBooks says | Result | What the accountant can do |
| --- | --- | --- |
| Unchanged, period open | Undone; the row returns to Ready | – |
| Reconciled | Stopped | Correct it in an open period |
| In a closed period | Stopped | Correct it in an open period |
| Edited since Aqqrue posted it | Stopped, showing both versions | Keep the QuickBooks version, or undo anyway |
| Already corrected | Stopped | Nothing; undoing would count the correction twice |

When undo stops, nothing changes in QuickBooks and the row stays cleared. The reason is saved, so it is still there after a reload.

If an entry is both edited and locked, the lock wins, so "undo anyway" is never offered.

### How it works

```text
Hold to Undo ──▶ re-read the QuickBooks entry
                   ├─ already corrected ─────────▶ stop
                   ├─ reconciled or closed ──────▶ stop ──▶ draft correction ──▶ approve ──▶ journal entry
                   ├─ edited since posting ──────▶ stop ──▶ keep their version, or undo anyway
                   └─ none of these ─────────────▶ unmatch the bank row, void the entry
```

**Spotting an edit.** QuickBooks gives an entry a new `SyncToken` on every change. Aqqrue remembers the one it posted and compares.

**Undo anyway** applies only to the version the accountant saw. If the entry changed again in the meantime, undo stops and shows the new differences.

**Matched rows** link to an entry that already existed, such as a bill payment. Undo only unmatches them, so edits to that entry don't stop it. Locks still do.

---

## 3. Correct a locked entry

A reconciled or closed entry can't be undone, so its category is fixed with a separate journal entry.

**Why not reverse it?** The money really left the bank. Reversing the whole expense would put the bank balance out. A correction moves the amount to the right category and leaves the bank account alone:

| Adobe, posted as Office Supplies | Debit | Credit |
| --- | ---: | ---: |
| Software Expense | $239.88 | |
| Office Supplies | | $239.88 |

It is dated today, in an open period, and needs its own approval. Undo never creates one by itself.

---

## 4. Try it

Use **Acme Robotics Inc.**, the default client. Run `yarn dev` and open http://localhost:3000. Before each walkthrough, restore the original data and reload the page:

```bash
curl -X POST http://localhost:3000/api/demo/reset
```

### Ten approvals

1. Click the **Chase Ink Visa** account card. The green button changes to **Approve 10 & Sync**.
2. Click it. The toast says "9 cleared · 1 QBO match pending".
3. Find Datadog, $320.00, in **P0 · Sync & QBO Faults** and note its entry number, such as `QBO-EXP-#10002`.
4. Open **QBO Sync Log**. Datadog is under "Stuck Between API & Feed"; the other nine are under Categorized.
5. Close the log and click **Finish Matching** on the Datadog card.
6. Open the log again. Datadog is now under Categorized with the same entry number.

Without choosing an account, the same button approves 58 rows: 57 clear and Datadog stays pending.

**Also there from the start:** McMaster-Carr, $640.00, needs its match finished, and Snowflake Cloud, $1,840.00, needs a re-check.

### Undo and corrections

1. Click **Review & Undo** in the "4 Cleared in QBO" bar at the bottom.
2. Press and hold **Hold to Undo** on each row for about a second:

| Row | Expected |
| --- | --- |
| Slack, $180.00 | Undone |
| Zoom, $160.00 | "Edited in QBO" |
| Staples, $94.20 | "Reconciled", on the statement ending Dec 5 |
| Adobe Creative Cloud, $239.88 | "Period Closed", through Oct 31 |

Click a reason to open the drawer.

**Zoom.** Compare the two versions, then choose one:
- **Keep QuickBooks Version** copies their edits into Aqqrue. The row stays cleared and can now be undone normally.
- **Hold to Undo Anyway** voids the entry, including their edits. Reset the data to try both.

**Adobe or Staples.**
1. Click **Correct in Open Period**, choose a category and click **Save Draft**. Nothing posts yet.
2. Close the drawer. The draft is a card in **Needs Judgment**.
3. Open it, check the debit and credit, and click **Approve Correction**.
4. The row shows "Corrected by QBO-JE-#…" and can't be undone.

---

## 5. Limits

- **QuickBooks is simulated.** Failed matches, timeouts, edits, reconciliations and closing dates come from the seed data. Finishing a match and re-checking always succeed.
- **The batch button says "Try again" for about two seconds** after a partly successful batch. That wording is misleading, since nothing should be approved again. It can't create a duplicate: the rows it posted can't be approved twice.
- **The toast names one stuck row.** If several get stuck, it gives the total, and the board lists them all.
- **Corrections cover single-category expenses only.** Splits and matches have to be fixed in QuickBooks.
- **Locks show up when undo is tried,** not before.
- **There is no way to reopen a period in the demo,** so "Hold to Try Again" always stops again.

---

## 6. Where it lives

| File | Does |
| --- | --- |
| `src/server/bank-feed/service.ts` | Approve: `approveTransactions`, `post`. Recover: `finishMatch`, `recheckTransaction`. Undo: `findUndoBlock`, `undoTransaction`, `acceptQboVersion`. Corrections: `saveCorrection`, `approveCorrection` |
| `src/server/bank-feed/seed.ts` | `QboEntry`: the simulated QuickBooks copy, which never reaches the browser |
| `src/components/bank-feed/BankFeedWorkspace.tsx` | Runs each action and shows its toast |
| `src/components/bank-feed/KanbanBoard.tsx` | Fault cards, the cleared bar, and draft corrections in Needs Judgment |
| `src/components/bank-feed/InspectorDrawer.tsx` | The preview before approving, and the recovery panel |
| `src/components/bank-feed/UndoPanel.tsx` | Undo reasons, differences and the correction form |
| `src/components/bank-feed/SyncLogDrawer.tsx` | For Review, Categorized and stuck rows, side by side |

Endpoints and types: [API_LLD.md](./API_LLD.md), sections 8–11 and 19–22.

### Tests

`yarn test:api` covers:

- **Approving:** ten approvals with one left pending, finishing it with the same entry, re-checking a timeout, and approving the same row twice at once.
- **Undoing:** each result in section 2, QuickBooks edited a second time, an entry both edited and locked, and an edited bill payment.
- **Correcting:** nothing posts before approval, and approving twice at once posts one entry.
