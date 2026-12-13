"use client";

import { createContext, type RefObject, useContext, useLayoutEffect } from "react";

const STORAGE_KEY = "aqqrue-last-scroll";
const SETTLE_MS = 150;
// A virtualized list can take a few frames to reach its full height.
const MAX_FRAMES = 10;

interface SavedScroll {
  /** The view these belong to. Only the last one is kept. */
  view: string;
  offsets: Record<string, number>;
}

/** Identifies the view on screen, or null while its rows are loading. */
export const ScrollViewContext = createContext<string | null>(null);

function read(view: string): SavedScroll {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as SavedScroll | null;
    if (saved?.view === view && typeof saved.offsets === "object") return saved;
  } catch {
    // Blocked or damaged storage only means starting at the top.
  }
  return { view, offsets: {} };
}

function write(view: string, part: string, offset: number) {
  try {
    const saved = read(view);
    saved.offsets[part] = Math.round(offset);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // Nothing to do: the position just won't be remembered.
  }
}

export function forgetScroll() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was stored.
  }
}

function remember(view: string, part: string, el: Element, events: EventTarget) {
  let frame = 0;
  let timer: number | undefined;

  const target = read(view).offsets[part] ?? 0;
  const restore = (framesLeft: number) => {
    el.scrollTop = target;
    if (framesLeft > 0 && Math.abs(el.scrollTop - target) > 1) {
      frame = requestAnimationFrame(() => restore(framesLeft - 1));
    }
  };
  if (target > 0) restore(MAX_FRAMES);

  const onScroll = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => write(view, part, el.scrollTop), SETTLE_MS);
  };
  events.addEventListener("scroll", onScroll, { passive: true });
  return () => {
    cancelAnimationFrame(frame);
    window.clearTimeout(timer);
    events.removeEventListener("scroll", onScroll);
  };
}

/** Puts a scroll area back where it was, and keeps track of it from then on. */
export function useRememberedScroll(part: string, ref: RefObject<HTMLElement | null>) {
  const view = useContext(ScrollViewContext);
  useLayoutEffect(() => {
    if (view && ref.current) return remember(view, part, ref.current, ref.current);
  }, [view, part, ref]);
}

/** The same for the page itself. */
export function useRememberedPageScroll(view: string | null) {
  useLayoutEffect(() => {
    if (view) return remember(view, "page", document.documentElement, window);
  }, [view]);
}
