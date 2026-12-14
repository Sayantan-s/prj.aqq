"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  ALL_ACCOUNTS,
  LAST_PLACE_COOKIE,
  parsePlace,
  type Place,
  placeToSearch,
} from "@/lib/bank-feed/place";

const THIRTY_DAYS = 60 * 60 * 24 * 30;
function rememberPlace(place: Place) {
  const value = encodeURIComponent(placeToSearch(place));
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${LAST_PLACE_COOKIE}=${value}; Path=/; Max-Age=${THIRTY_DAYS}; SameSite=Lax${secure}`;
}

/**
 * Where the accountant is, kept in step with the URL and the last-place cookie. `navigate` changes
 * part of it. A different client or view adds a step for the Back button; a different account, or
 * `replace`, updates the current step.
 */
export function usePlace(initial: Place) {
  const [place, setPlace] = useState(initial);
  // Several changes can land in one event, before the next render.
  const latest = useRef(initial);

  const show = (next: Place) => {
    latest.current = next;
    setPlace(next);
    rememberPlace(next);
  };

  const navigate = (patch: Partial<Place>, { replace = false } = {}) => {
    const from = latest.current;
    const leavingClient = patch.client !== undefined && patch.client !== from.client;
    const next: Place = {
      ...from,
      ...(leavingClient && { account: ALL_ACCOUNTS }),
      ...patch,
    };
    const url = placeToSearch(next);
    if (url === placeToSearch(from)) return;

    const isNewStep = next.client !== from.client || next.view !== from.view;
    if (isNewStep && !replace) window.history.pushState(null, "", url);
    else window.history.replaceState(null, "", url);
    show(next);
  };

  const onPopState = useEffectEvent(() => {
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

  return [place, navigate] as const;
}
