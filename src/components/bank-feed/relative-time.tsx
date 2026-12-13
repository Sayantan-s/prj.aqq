"use client";

import { useSyncExternalStore } from "react";

// One clock for every label on the page.
let now = Date.now();
let timer: number | undefined;
const subscribers = new Set<() => void>();

function subscribe(notify: () => void) {
  now = Date.now();
  subscribers.add(notify);
  timer ??= window.setInterval(() => {
    now = Date.now();
    for (const subscriber of subscribers) subscriber();
  }, 30_000);
  return () => {
    subscribers.delete(notify);
    if (subscribers.size > 0) return;
    window.clearInterval(timer);
    timer = undefined;
  };
}

function formatAgo(iso: string, from: number) {
  const minutes = Math.floor((from - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1_440) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / 1_440)}d ago`;
}

export function RelativeTime({ value }: { value: string }) {
  const from = useSyncExternalStore(
    subscribe,
    () => now,
    () => now,
  );
  return <time dateTime={value}>{formatAgo(value, from)}</time>;
}
