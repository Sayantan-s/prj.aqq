"use client";

import { useMutation } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  type ApiFailure,
  isApiFailure,
  type Transaction,
  type UpdateTransactionRequest,
  updateTransactionMutation,
} from "@/lib/api";
import { ERROR_STATUS } from "@/lib/bank-feed/error-status";
import { omitKey } from "@/lib/omit-key";
import { SaveTiming } from "@/lib/bank-feed/enums";
import type { EditRow } from "@/lib/bank-feed/feed-row";

const TYPING_PAUSE_MS = 400;

interface Entry {
  /** Edits not sent yet. */
  patch: UpdateTransactionRequest;
  timer?: number;
  /** The save in progress. Resolves to whether it worked. */
  saving?: Promise<boolean>;
}

const isEmpty = (patch: UpdateTransactionRequest) => Object.keys(patch).length === 0;

/**
 * Shows edits immediately and saves them in the background, one request at a time per row, so an
 * older save can never land on top of a newer one.
 */
export function useRowEdits({
  onSaved,
  onFailure,
}: {
  onSaved: (transaction: Transaction) => void;
  onFailure: (failure: ApiFailure) => void;
}) {
  const [drafts, setDrafts] = useState<Record<string, UpdateTransactionRequest>>({});
  const entries = useRef(new Map<string, Entry>());
  const { mutateAsync } = useMutation(updateTransactionMutation());

  const syncDraft = (id: string, patch: UpdateTransactionRequest) =>
    setDrafts((prev) => (isEmpty(patch) ? omitKey(prev, id) : { ...prev, [id]: patch }));

  const send = async (id: string, entry: Entry, sent: UpdateTransactionRequest) => {
    let saved = true;
    try {
      const { data } = await mutateAsync({
        path: { transactionId: id },
        body: sent,
        // Lets a save started as the tab closes still finish.
        keepalive: true,
      });
      onSaved(data);
    } catch (failure) {
      saved = false;
      if (isApiFailure(failure)) {
        onFailure(failure);
        // Keep the work if the server was the problem; the next save sends it again.
        if (ERROR_STATUS[failure.error.code] >= 500) entry.patch = { ...sent, ...entry.patch };
      }
    }
    entry.saving = undefined;
    syncDraft(id, entry.patch);
    return saved;
  };

  /** A blank vendor isn't valid, so while typing it waits; otherwise it is dropped. */
  const save = async (id: string, stillTyping = false): Promise<boolean> => {
    const entry = entries.current.get(id);
    if (!entry) return true;
    window.clearTimeout(entry.timer);
    if (entry.saving) return (await entry.saving) && save(id, stillTyping);

    const { vendorName, ...rest } = entry.patch;
    const blankVendor = vendorName !== undefined && vendorName.trim() === "";
    const sent = blankVendor ? rest : entry.patch;
    entry.patch = blankVendor && stillTyping ? { vendorName } : {};
    if (isEmpty(sent)) {
      syncDraft(id, entry.patch);
      return true;
    }
    entry.saving = send(id, entry, sent);
    return entry.saving;
  };

  const edit: EditRow = (id, patch, when = SaveTiming.Now) => {
    const entry = entries.current.get(id) ?? { patch: {} };
    entries.current.set(id, entry);
    entry.patch = { ...entry.patch, ...patch };
    setDrafts((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
    window.clearTimeout(entry.timer);
    if (when === SaveTiming.Now) void save(id, true);
    else entry.timer = window.setTimeout(() => void save(id, true), TYPING_PAUSE_MS);
  };

  // Leaving mid-word must not lose what was typed since the last pause.
  const saveAll = useEffectEvent(() => {
    for (const id of entries.current.keys()) void save(id, true);
  });
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") saveAll();
    };
    const onPageHide = () => saveAll();
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, []);

  const discardAll = () => {
    for (const entry of entries.current.values()) window.clearTimeout(entry.timer);
    entries.current.clear();
    setDrafts({});
  };

  return { drafts, edit, save: (id: string) => save(id), discardAll };
}
