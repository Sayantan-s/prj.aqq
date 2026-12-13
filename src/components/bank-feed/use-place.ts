"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { LAST_PLACE_COOKIE, parsePlace, type Place, placeToSearch } from "@/lib/bank-feed/place";

const THIRTY_DAYS = 60 * 60 * 24 * 30;
// Browsers limit how often a page may change its URL, and typing in the search would hit that.
const URL_PAUSE_MS = 200;

function rememberPlace(place: Place) {
  const value = encodeURIComponent(placeToSearch(place));
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${LAST_PLACE_COOKIE}=${value}; Path=/; Max-Age=${THIRTY_DAYS}; SameSite=Lax${secure}`;
}

/**
 * Where the accountant is, kept in step with the URL and the last-place cookie. `go` changes part
 * of it. A different client, view or row adds a step for the Back button; anything else, or
 * `replace`, updates the current step.
 */
export function usePlace(initial: Place) {
  const [place, setPlace] = useState(initial);
  // Several changes can land in one event, before the next render.
  const latest = useRef(initial);
  const urlTimer = useRef<number | undefined>(undefined);

  const show = (next: Place) => {
    latest.current = next;
    setPlace(next);
    rememberPlace(next);
  };

  const go = (patch: Partial<Place>, { replace = false } = {}) => {
    const from = latest.current;
    const leavingClient = patch.client !== undefined && patch.client !== from.client;
    const next: Place = {
      ...from,
      ...(leavingClient && { account: "all", row: null }),
      ...patch,
    };
    const url = placeToSearch(next);
    if (url === placeToSearch(from)) return;

    window.clearTimeout(urlTimer.current);
    const isNewStep =
      next.client !== from.client || next.view !== from.view || next.row !== from.row;
    if (isNewStep && !replace) {
      // The step being left may still have a change waiting to be written.
      const leaving = placeToSearch(from);
      if (window.location.search !== leaving) window.history.replaceState(null, "", leaving);
      window.history.pushState(null, "", url);
    } else {
      urlTimer.current = window.setTimeout(
        () => window.history.replaceState(null, "", url),
        URL_PAUSE_MS,
      );
    }
    show(next);
  };

  const onPopState = useEffectEvent(() => {
    window.clearTimeout(urlTimer.current);
    show(parsePlace(new URLSearchParams(window.location.search)));
  });
  // With several tabs open, the one used last is the one to come back to.
  const onFocus = useEffectEvent(() => rememberPlace(latest.current));

  useEffect(() => {
    onFocus();
    const controller = new AbortController();
    const { signal } = controller;
    window.addEventListener("popstate", () => onPopState(), { signal });
    window.addEventListener("focus", () => onFocus(), { signal });
    return () => controller.abort();
  }, []);

  return [place, go] as const;
}
