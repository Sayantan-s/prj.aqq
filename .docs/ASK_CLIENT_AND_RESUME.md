# Ask the Client and Resume

What happens when only the client knows what a charge was for.

> **Scenario:** An $86 Amazon charge could be office supplies or a personal purchase. The bank description, `AMZN MKTP US*2R9K41 SEATTLE WA`, doesn't say which. Ask the client, keep working on other rows, then come back when they reply.

One rule runs through it: **a question pauses one row, never the accountant.**

```text
Needs Info ──▶ Ask Client ──▶ Waiting on Client ──▶ Client Replied ──▶ Approve ──▶ Cleared in QBO
                                     │                     ▲
                                     │   a few seconds     │
                                     └─────────────────────┘
                              the accountant works on other rows
```

In code, the row's `readiness` goes `missing_document` → `waiting_on_client` → `client_replied` → `syncing_to_qbo` → `cleared_in_qbo`.

---

## 1. Why this is hard

- **Guessing is costly.** A personal purchase booked as office supplies puts a false expense in the client's books.
- **Asking is slow.** If the question holds up the screen, every other row waits for one answer.
- **Answers get lost.** Hours later, the accountant has to find the row and remember why they asked.

---

## 2. What the accountant does

### See that information is missing

The row sits in **P1/P2 · Needs Judgment** with a "Needs Info" badge, 42% AI confidence and the reason: Amazon mixes office supplies, hardware and personal items. Its category is "Uncategorized Expense" and it can't be approved.

If they already know the answer, they can choose a category instead of asking, and the row becomes ready. Changing only the memo doesn't unblock it, because the category is what's missing.

### Ask

**Ask Client**, on the card or in the drawer, opens a chat with the question already written:

> Hi Maya, what was the $86.00 Amazon Marketplace charge on Dec 7 for?

They can edit it before sending. The amount, merchant and date are filled in so the client can recognise the charge.

### Keep working

Once sent, the row moves to **Waiting on Client**, showing when it was asked and the question. Nothing else is locked:

- Every other row can still be edited and approved, and the accountant can switch client.
- The waiting row can't be approved and is left out of bulk approval.
- The chat floats over the feed and can be closed.

### Come back

The reply arrives without a refresh, and can be found from wherever the accountant is:

| Where | What they see |
| --- | --- |
| Toast | "Maya Chen replied on Amazon Marketplace", with **Open chat**. Names the client if it's a different one. Not shown if that chat or the inbox is already open |
| Kanban | The card moves to **P1 · Ready to Resume** with the reply on it |
| Feed table | In the **Needs Review** tab |
| Messages button | Unread count across all clients |
| Client switcher | The client moves up, marked with its replies |

### Decide

The drawer puts the context together: what was asked, what the client said, and the earlier note ("Checked vendor SKU…").

The reply also fills in a proposal, here "Office Supplies" with the memo "Client confirmed: printer paper & labels". **It is only a proposal.** The accountant can change it, for example to "Owner Draw (Personal)", and nothing goes to QuickBooks until they approve.

---

## 3. How it works

```text
Ask     POST /api/transactions/{id}/questions
          add the message, set waiting_on_client
          store the pending reply: when it is due, plus the category and memo at that moment

Reply   GET /api/messages/incoming?after={cursor}       every 2 seconds
          deliver any reply that is due
          add the message, set client_replied, fill in the proposal
          the browser refreshes its data, then shows the toast

Post    POST /api/clients/{clientId}/approvals
```

There is no real client in this prototype. The reply is scripted and due 4 to 9 seconds after the question. There is no timer on the server: the due time is stored with the row, and the next read delivers the reply. That is why a reply still arrives after a server restart.

### What it guarantees

| Risk | What prevents it |
| --- | --- |
| The reply overwrites the accountant's work | The category and memo are saved when asking. The reply fills in each one only if it hasn't changed since |
| The reply pulls back a row that has moved on | It is added to the chat, but the row's state changes only if it is still waiting |
| The same reply is announced twice | Each poll sends a cursor and gets only what came after it. Opening the app gets a fresh cursor, so old replies don't show up as new |
| A reply is missed while the tab is hidden | Polling pauses, then catches up from the same cursor |
| A row is posted before the answer | The server refuses to approve a waiting row (`409 INVALID_STATE`), whatever the screen shows |
| An unsent question is lost | It is saved in the browser. See `RESUME_WHERE_YOU_LEFT_OFF.md` |

Confidence stays at 42% throughout. The reply changes whether the row is ready to act on, not how sure the AI was.

### Files

| File | Job |
| --- | --- |
| `src/server/bank-feed/service.ts` | `askClient`, `deliverReply`, `listIncomingMessages`, and the approval checks |
| `src/server/bank-feed/scripts.ts` | The scripted replies and their timing |
| `src/lib/api/use-incoming-messages.ts` | Polls for replies and announces each once |
| `src/components/messenger/` | The chat, the inbox and the drafted question |
| `src/components/bank-feed/KanbanBoard.tsx` | The Needs Judgment, Waiting on Client and Ready to Resume columns |
| `src/components/bank-feed/InspectorDrawer.tsx` | The question, reply and earlier note together |

---

## 4. Try it

1. Open Acme Robotics and find **Amazon Marketplace** (-$86.00) in **P1/P2 · Needs Judgment**.
2. Choose **Ask Client** and send the question. The card moves to **Waiting on Client**.
3. Close the chat and approve another row.
4. Within about ten seconds a toast says Maya replied, and the card moves to **P1 · Ready to Resume**.
5. Open it, check the reply and the proposed category, and approve.

To start again, reset the demo: hold Ctrl and press R, then D.

`yarn test:api` covers the server side: a row that waits and then resumes, a reply that arrives once and keeps edits made meanwhile, and a follow-up on a row that is already waiting.

---

## 5. Limits

- **The scripted Amazon reply is always "office supplies".** To show the personal case, change the category to "Owner Draw (Personal)" before approving.
- **A question can't be withdrawn.** If the accountant finds the answer themselves, they can edit the row, but can't approve it until the client replies.
- **A row with a reply can be approved as "Uncategorized Expense"** if the accountant sets that category. The app doesn't check for it.
- **No reminders.** A waiting row shows how long ago it was asked, but nothing prompts a follow-up.
- **In a real version,** messages would go out by email or chat, and the AI would suggest a category from the client's actual words.
