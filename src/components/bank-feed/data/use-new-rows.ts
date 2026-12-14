"use client";

import { useEffect, useMemo, useState } from "react";

/** How long a row stays marked as new. */
const HIGHLIGHT_MS = 20_000;
/** How long a row counts as having just arrived, so its tag animates in. */
const ARRIVAL_MS = 1_200;

interface Highlight {
  /** Zero once the row is no longer arriving. */
  arrivingUntil: number;
  expiresAt: number;
}
type Highlights = Record<string, Highlight>;

const nextChange = (highlights: Highlights, now: number) =>
  Math.min(
    ...Object.values(highlights).flatMap(({ arrivingUntil, expiresAt }) =>
      arrivingUntil > now ? [arrivingUntil, expiresAt] : [expiresAt],
    ),
  );

/** Drops what has run out. Returns the same object if nothing has, so React can skip it. */
function advance(highlights: Highlights, now: number): Highlights {
  let changed = false;
  const next: Highlights = {};
  for (const [id, highlight] of Object.entries(highlights)) {
    if (highlight.expiresAt <= now) {
      changed = true;
    } else if (highlight.arrivingUntil > 0 && highlight.arrivingUntil <= now) {
      next[id] = { ...highlight, arrivingUntil: 0 };
      changed = true;
    } else {
      next[id] = highlight;
    }
  }
  return changed ? next : highlights;
}

/** Marks recovered rows as new for a while, so they can be found among the others. */
export function useNewRows() {
  const [highlights, setHighlights] = useState<Highlights>({});

  useEffect(() => {
    if (Object.keys(highlights).length === 0) return;
    const now = Date.now();
    const timer = window.setTimeout(
      () => setHighlights((prev) => advance(prev, Date.now())),
      Math.max(0, nextChange(highlights, now) - now),
    );
    return () => window.clearTimeout(timer);
  }, [highlights]);

  const newRowIds = useMemo(() => new Set(Object.keys(highlights)), [highlights]);
  const justArrivedRowIds = useMemo(
    () => new Set(Object.keys(highlights).filter((id) => highlights[id].arrivingUntil > 0)),
    [highlights],
  );

  return {
    newRowIds,
    justArrivedRowIds,
    /** Marks rows as new from now, for when they are first seen some time after the pull. */
    highlight: (ids: string[]) => {
      const now = Date.now();
      const highlight = { arrivingUntil: now + ARRIVAL_MS, expiresAt: now + HIGHLIGHT_MS };
      const added = Object.fromEntries(ids.map((id) => [id, highlight]));
      setHighlights((prev) => ({ ...prev, ...added }));
    },
    drop: (ids: string[]) =>
      setHighlights((prev) => {
        if (ids.every((id) => !(id in prev))) return prev;
        const dropped = new Set(ids);
        return Object.fromEntries(Object.entries(prev).filter(([id]) => !dropped.has(id)));
      }),
    clear: () => setHighlights({}),
  };
}
