"use client";

import { AlertTriangle } from "lucide-react";
import { Children, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useScrollEdges } from "./use-scroll-edges";

export const KanbanColumnId = {
  Faults: "faults",
  Resumable: "resumable",
  Judgment: "judgment",
  Waiting: "waiting",
} as const;
export type KanbanColumnId = (typeof KanbanColumnId)[keyof typeof KanbanColumnId];

interface ColumnStyle {
  title: string;
  emptyText: string;
  frame: string;
  /** Matches the frame's color, so cards fade out under it. */
  fade: string;
  badge: string;
}

const COLUMNS: Record<KanbanColumnId, ColumnStyle> = {
  [KanbanColumnId.Faults]: {
    title: "P0 · Sync & QBO Faults",
    emptyText: "All accounts pulled completely and zero partial QBO matches pending.",
    frame: "border-amber-300/70 bg-amber-50/40 dark:bg-amber-950/10",
    fade: "from-amber-50/95 dark:from-amber-950/80",
    badge: "bg-amber-600 text-white",
  },
  [KanbanColumnId.Resumable]: {
    title: "P1 · Ready to Resume",
    emptyText: "Unblocked client replies & uploaded split reports land here.",
    frame: "border-sky-300/70 bg-sky-50/40 dark:bg-sky-950/10",
    fade: "from-sky-50/95 dark:from-sky-950/80",
    badge: "bg-sky-600 text-white",
  },
  [KanbanColumnId.Judgment]: {
    title: "P1/P2 · Needs Judgment",
    emptyText: "No ambiguous matches or missing documents remaining.",
    frame: "border-border bg-card/70",
    fade: "from-card/95",
    badge: "bg-foreground text-background",
  },
  [KanbanColumnId.Waiting]: {
    title: "Waiting on Client",
    emptyText: "Ask a client about a vague charge to park it here without blocking other work.",
    frame: "border-border bg-card/40",
    fade: "from-card/95",
    badge: "bg-muted-foreground/80 text-white",
  },
};

/** Pass `loading` with skeleton cards as children while the rows are on their way. */
export function KanbanColumn({
  id,
  count = 0,
  loading = false,
  children,
}: {
  id: KanbanColumnId;
  count?: number;
  loading?: boolean;
  children: ReactNode;
}) {
  const { title, emptyText, frame, fade, badge } = COLUMNS[id];
  const scroll = useScrollEdges(count);
  const isEmpty = Children.toArray(children).length === 0;
  const fadeBase =
    "pointer-events-none absolute right-0 left-0 to-transparent transition-opacity duration-150 ease-(--ease-out)";

  return (
    <div
      className={cn(
        "flex h-[460px] flex-col gap-2.5 rounded-2xl border p-3 lg:h-[calc(100vh-390px)] lg:max-h-[540px] lg:min-h-[380px]",
        frame,
      )}
    >
      <div className="flex shrink-0 items-center justify-between px-1 py-0.5">
        <div className="flex items-center gap-1.5">
          {id === KanbanColumnId.Faults && <AlertTriangle className="size-3.5 text-amber-700" />}
          <h2 className="text-xs font-semibold tracking-tight text-foreground">{title}</h2>
        </div>
        <span
          className={cn(
            "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
            loading ? "bg-foreground/[0.07] text-transparent" : badge,
          )}
        >
          {count}
        </span>
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          ref={scroll.ref}
          onScroll={scroll.update}
          className="flex h-full [scrollbar-width:thin] flex-col gap-2.5 overflow-y-auto overscroll-contain pr-0.5 [-ms-overflow-style:none]"
        >
          {isEmpty ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border/80 p-5 text-center">
              <p className="text-[11px] leading-relaxed text-muted-foreground">{emptyText}</p>
            </div>
          ) : (
            children
          )}
        </div>

        <div
          aria-hidden
          className={cn(
            fadeBase,
            "top-0 h-5 bg-gradient-to-b",
            fade,
            scroll.hasMoreAbove ? "opacity-100" : "opacity-0",
          )}
        />
        <div
          aria-hidden
          className={cn(
            fadeBase,
            "bottom-0 h-6 bg-gradient-to-t",
            fade,
            scroll.hasMoreBelow ? "opacity-100" : "opacity-0",
          )}
        />
      </div>
    </div>
  );
}
