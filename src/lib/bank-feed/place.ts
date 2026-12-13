/*
 * Where the accountant is in the app. The URL holds it, and a cookie remembers the last one, so
 * the bare address can send them back. Shared by the proxy, the page and the browser.
 * See .docs/RESUME_WHERE_YOU_LEFT_OFF.md.
 */

const VIEWS = ["kanban", "table"] as const;
const TABLE_TABS = ["all", "review", "ready", "synced"] as const;

export type ViewMode = (typeof VIEWS)[number];
export type TableTab = (typeof TABLE_TABS)[number];

export interface Place {
  client: string;
  view: ViewMode;
  /** An account id, or "all". */
  account: string;
  tab: TableTab;
  /** The table's search text. */
  q: string;
  /** The transaction open in the inspector. */
  row: string | null;
  /** The open chat's transaction, "inbox" for the list of chats, or null when closed. */
  chat: string | null;
  /** Whether the QuickBooks sync log is open. */
  log: boolean;
}

export const DEFAULT_PLACE: Place = {
  client: "acme",
  view: "kanban",
  account: "all",
  tab: "all",
  q: "",
  row: null,
  chat: null,
  log: false,
};

export const LAST_PLACE_COOKIE = "aqqrue-last-place";
export const MAX_SEARCH_LENGTH = 100;

const ID = /^[\w-]{1,64}$/;

/** Anything missing or invalid falls back to its default, so any URL or cookie is safe to read. */
export function parsePlace(params: URLSearchParams): Place {
  const id = (key: string) => {
    const value = params.get(key);
    return value !== null && ID.test(value) ? value : null;
  };
  return {
    client: id("client") ?? DEFAULT_PLACE.client,
    view: VIEWS.find((v) => v === params.get("view")) ?? DEFAULT_PLACE.view,
    account: id("account") ?? DEFAULT_PLACE.account,
    tab: TABLE_TABS.find((t) => t === params.get("tab")) ?? DEFAULT_PLACE.tab,
    q: (params.get("q") ?? "").slice(0, MAX_SEARCH_LENGTH),
    row: id("row"),
    chat: id("chat"),
    log: params.get("log") === "1",
  };
}

/** The query string for a place. Only `client` is always there: without it, a URL means "resume". */
export function placeToSearch(place: Place): string {
  const params = new URLSearchParams({ client: place.client });
  if (place.view !== DEFAULT_PLACE.view) params.set("view", place.view);
  if (place.account !== DEFAULT_PLACE.account) params.set("account", place.account);
  if (place.tab !== DEFAULT_PLACE.tab) params.set("tab", place.tab);
  if (place.q) params.set("q", place.q);
  if (place.row) params.set("row", place.row);
  if (place.chat) params.set("chat", place.chat);
  if (place.log) params.set("log", "1");
  return `?${params}`;
}
