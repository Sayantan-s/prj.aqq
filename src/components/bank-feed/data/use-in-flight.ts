"use client";

import { useState } from "react";
import { type ApiFailure, isApiFailure } from "@/lib/api";
import type { InFlightStatus } from "@/lib/bank-feed/enums";

/** Runs an action on some rows. Resolves to null if it fails or their edits can't be saved. */
export type RunOnRows = <T>(
  ids: string[],
  status: InFlightStatus | null,
  action: () => Promise<T>,
) => Promise<T | null>;

/** Runs actions on rows, marking them as in progress until QuickBooks has answered. */
export function useInFlight({
  saveEdits,
  onFailure,
}: {
  /** Saves a row's pending edits first. Resolves to whether it worked. */
  saveEdits: (id: string) => Promise<boolean>;
  onFailure: (failure: ApiFailure) => void;
}) {
  const [statuses, setStatuses] = useState<Record<string, InFlightStatus>>({});

  const start = (ids: string[], status: InFlightStatus) =>
    setStatuses((prev) => ({ ...prev, ...Object.fromEntries(ids.map((id) => [id, status])) }));
  const finish = (ids: string[]) => {
    const done = new Set(ids);
    setStatuses((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => !done.has(id))));
  };

  const run: RunOnRows = async (ids, status, action) => {
    if (status) start(ids, status);
    try {
      const saved = await Promise.all(ids.map(saveEdits));
      return saved.every(Boolean) ? await action() : null;
    } catch (failure) {
      if (!isApiFailure(failure)) throw failure;
      onFailure(failure);
      return null;
    } finally {
      if (status) finish(ids);
    }
  };

  return { statuses, run };
}
