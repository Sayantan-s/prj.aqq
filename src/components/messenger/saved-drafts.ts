"use client";

import { useSyncExternalStore } from "react";

/*
 * Unsent messages, by transaction. They stay in this browser: they are the accountant's words to a
 * client, so they don't belong in a URL or a cookie.
 */
const STORAGE_KEY = "aqqrue-unsent-messages";

function readStored() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function parseDrafts(stored: string | null): Record<string, string> {
  try {
    const saved: unknown = JSON.parse(stored ?? "{}");
    if (typeof saved !== "object" || saved === null) return {};
    return Object.fromEntries(
      Object.entries(saved).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    );
  } catch {
    return {};
  }
}

function onOtherTabChange(notify: () => void) {
  window.addEventListener("storage", notify);
  return () => window.removeEventListener("storage", notify);
}

/** Empty on the server, which can't see this browser's storage. */
export function useSavedDrafts() {
  return parseDrafts(useSyncExternalStore(onOtherTabChange, readStored, () => null));
}

/** Saves one draft, reading the rest again first because another tab may have changed them. */
export function saveDraft(transactionId: string, text: string) {
  const drafts = parseDrafts(readStored());
  if (text.trim()) drafts[transactionId] = text;
  else delete drafts[transactionId];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
  } catch {
    // Storage is full or blocked; the draft still works until the page closes.
  }
}

/** Drops a message that was sent, unless the next one has been started since. */
export function dropSentDraft(transactionId: string, sent: string) {
  if (parseDrafts(readStored())[transactionId] === sent) saveDraft(transactionId, "");
}

export function forgetDrafts() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was stored.
  }
}
