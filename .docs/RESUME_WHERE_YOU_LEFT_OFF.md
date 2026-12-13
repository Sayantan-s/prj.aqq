# Resume Where You Left Off

> **Scenario:** An accountant is checking the $120 Figma charge in Acme's feed table. They leave. Hours later they open `aqqrue.com`, and the app puts them back on that row, in that table, with the same search.

The idea comes from Notion: every view has its own URL, and the bare address means "take me back".

---

## 1. What comes back

| Comes back | Doesn't |
| --- | --- |
| Client, Kanban or table, account filter | Toasts and the client switcher |
| Table tab and search text | Table sort and column widths |
| The row open in the inspector | Ticked rows for bulk approval |
| The open chat, the inbox, or the sync log | The inbox's own filter |
| Unsent chat messages | |
| Scroll position of the page, columns and table | |

Edits to a row (category, memo, splits) were already saved by the API, so they come back too. Bulk ticks are left out on purpose: the accountant should choose again what to post to QuickBooks.

---

## 2. How it works

```text
While working
  click a row ──▶ go({ row: "tx-figma-120" })
                    ├─ React state   the screen changes at once
                    ├─ URL           /?client=acme&view=table&q=figma&row=tx-figma-120
                    └─ cookie        aqqrue-last-place = the same query string

Coming back
  open "/" ──▶ src/proxy.ts reads the cookie
                 ──▶ 307 to /?client=acme&view=table&q=figma&row=tx-figma-120
                       ──▶ src/app/page.tsx reads the URL and renders the table
                             ──▶ the browser restores scroll and unsent messages
```

The redirect happens on the server before anything is drawn, so the default board never flashes first. Any URL that has a `client` is used as it is, so a shared link always beats the remembered place.

### What is kept where

| What | Where | Why |
| --- | --- | --- |
| The place | URL | Can be shared and bookmarked; Back works |
| The last place | Cookie, 30 days | The server has to read it to redirect |
| Unsent messages | `localStorage` | Words meant for a client shouldn't be in a URL, a cookie or a server log |
| Scroll | `localStorage`, last view only | Survives closing the tab |

### Files

| File | Job |
| --- | --- |
| `src/lib/bank-feed/place.ts` | The `Place` type, and turning it into a query string and back |
| `src/proxy.ts` | Redirects the bare address |
| `src/app/page.tsx` | Reads the place from the URL for the first render |
| `src/components/bank-feed/use-place.ts` | `[place, go]`: state, URL, cookie and the Back button |
| `src/components/bank-feed/use-remembered-scroll.ts` | Saves and restores scroll |
| `src/components/messenger/saved-drafts.ts` | Saves unsent messages |
| `src/components/bank-feed/use-row-edits.ts` | Saves unfinished typing when the page is hidden |

---

## 3. Rules

**Back button.** Changing the client, the view or the open row adds a step. Account, tab, search, chat and sync log update the current step, so Back doesn't undo a search letter by letter.

**Several tabs.** The tab used last is the one that comes back.

**Places that no longer exist.** These are checked after the data loads and corrected without an error:

| Gone | Goes to |
| --- | --- |
| Client | Acme, the default |
| Account | All accounts |
| Row | The same view with the inspector closed |
| Chat | The inbox |

A row whose status changed while the accountant was away still opens and shows its current status.

**Last keystrokes.** Text fields save 400 ms after typing stops. Leaving inside that gap used to lose the text. Now anything waiting is saved when the page is hidden, using `keepalive` so the request finishes after the tab closes.

**Unsent messages.** A message stays saved until the server accepts it, so a failed send or a closed tab doesn't lose it.

**Safety.** The cookie is never used as a URL. It is parsed into a `Place` and written out again, so a tampered cookie can only lead somewhere inside the app.

**Reset demo** goes back to Acme's board and clears saved messages and scroll.

---

## 4. Remembering something new

For anything that is part of *where the user is*:

1. Add it to `Place` and `DEFAULT_PLACE` in `place.ts`.
2. Read it in `parsePlace`, falling back to the default when it isn't valid.
3. Write it in `placeToSearch`, only when it differs from the default.
4. Use `place.x` and `go({ x })` instead of `useState`.

To make it a Back step, add it to `isNewStep` in `use-place.ts`. If it belongs to one client, clear it there when the client changes.

Don't put private text in `Place`, because it ends up in the URL. The table search is the one piece of free text there.

For a new scroll area, call `useRememberedScroll("name", ref)` inside the workspace.

---

## 5. Limits

- **One browser only.** The app has no login, so a place saved on the server would be shared by everyone. Once accounts exist, save the same query string per user and have the proxy use it when there is no cookie.
- **Safari** limits cookies written by scripts to 7 days. Each visit renews it.
- **Scroll** is a distance in pixels, so it can be slightly off if rows were added or cleared meanwhile.
- **Shared computers.** Unsent messages stay in the browser. A version with login should clear them on sign-out.

---

## 6. Tests

`yarn test:api` covers the URL format, the redirect, tampered cookies, and that the server sends the right view first.

The rest was checked by hand in Chrome, with no automated test yet: closing and reopening a tab, Back and Forward, scroll, unsent messages, saving on close, missing clients, accounts and rows, and several tabs.
