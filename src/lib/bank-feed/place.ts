import { ViewMode } from "./enums";

/*
 * Where the accountant is working: which client, view and account. The URL holds it, and a cookie
 * remembers the last one, so the bare address can send them back. Shared by the proxy, the page
 * and the browser.
 */

const VIEWS = Object.values(ViewMode);

/** The account filter when no single account is picked. */
export const ALL_ACCOUNTS = "all";

export interface Place {
  client: string;
  view: ViewMode;
  /** An account id, or `ALL_ACCOUNTS`. */
  account: string;
}

export const DEFAULT_PLACE: Place = {
  client: "acme",
  view: ViewMode.Kanban,
  account: ALL_ACCOUNTS,
};

export const LAST_PLACE_COOKIE = "aqqrue-last-place";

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
  };
}

/** The query string for a place. Only `client` is always there: without it, a URL means "resume". */
export function placeToSearch(place: Place): string {
  const params = new URLSearchParams({ client: place.client });
  if (place.view !== DEFAULT_PLACE.view) params.set("view", place.view);
  if (place.account !== DEFAULT_PLACE.account) params.set("account", place.account);
  return `?${params}`;
}
