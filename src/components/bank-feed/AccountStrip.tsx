"use client";

import useEmblaCarousel from "embla-carousel-react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  GripHorizontal,
  Landmark,
} from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatedBadge } from "@/components/motion/animated-badge";
import { NumberTicker } from "@/components/motion/number-ticker";
import { RefreshButton } from "@/components/motion/refresh-button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/motion/tooltip";
import type { Account } from "@/lib/api";
import { cn } from "@/lib/utils";
import { RelativeTime } from "./relative-time";

interface AccountStripProps {
  accounts: Account[];
  selectedAccountId: string | "all";
  onSelectAccount: (accountId: string | "all") => void;
  onRetryAccountPull: (accountId: string) => Promise<void>;
}

const VIRTUAL_OVERSCAN = 2;
const DRAG_INTENT_PX = 6;

export function AccountStrip({
  accounts,
  selectedAccountId,
  onSelectAccount,
  onRetryAccountPull,
}: AccountStripProps) {
  const reduceMotion = useReducedMotion();

  // Accounts with sync issues come first, as of when the strip opened. A recovered account keeps
  // its place: moving it would slide another card's Retry button under the pointer.
  const [issuesFirst] = useState(
    () => new Set(accounts.filter((a) => a.syncStatus === "incomplete_pull").map((a) => a.id)),
  );
  const sortedAccounts = useMemo(
    () =>
      accounts.toSorted((a, b) => Number(issuesFirst.has(b.id)) - Number(issuesFirst.has(a.id))),
    [accounts, issuesFirst],
  );

  const emblaOptions = useMemo(
    () => ({
      align: "start" as const,
      dragFree: true,
      containScroll: "trimSnaps" as const,
      dragThreshold: DRAG_INTENT_PX,
      duration: reduceMotion ? 0 : 24,
      skipSnaps: Boolean(reduceMotion),
    }),
    [reduceMotion],
  );

  const [emblaRef, emblaApi] = useEmblaCarousel(emblaOptions);

  // Only show grabbing cursor once pointer actually moves past DRAG_INTENT_PX
  const pointerDownRef = useRef<{ active: boolean; startX: number; moved: boolean }>({
    active: false,
    startX: 0,
    moved: false,
  });
  const [isDragging, setIsDragging] = useState(false);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(sortedAccounts.length > 3);
  const [visibleRange, setVisibleRange] = useState(() => ({
    start: 0,
    end: Math.min(Math.max(0, sortedAccounts.length - 1), 4),
  }));

  const accountSignature = useMemo(
    () => sortedAccounts.map((a) => a.id).join("|"),
    [sortedAccounts],
  );

  const syncCarouselState = useCallback(() => {
    if (!emblaApi) return;

    const progress = emblaApi.scrollProgress();
    const hasScrollableOverflow = emblaApi.scrollSnapList().length > 1;
    setCanScrollPrev(emblaApi.canScrollPrev() || (hasScrollableOverflow && progress > 0.005));
    setCanScrollNext(emblaApi.canScrollNext() || (hasScrollableOverflow && progress < 0.995));

    const inView = emblaApi.slidesInView();
    if (inView.length === 0) return;

    const minVisible = Math.min(...inView);
    const maxVisible = Math.max(...inView);
    const nextStart = Math.max(0, minVisible - VIRTUAL_OVERSCAN);
    const nextEnd = Math.min(sortedAccounts.length - 1, maxVisible + VIRTUAL_OVERSCAN);

    setVisibleRange((prev) =>
      prev.start === nextStart && prev.end === nextEnd ? prev : { start: nextStart, end: nextEnd },
    );
  }, [emblaApi, sortedAccounts.length]);

  useEffect(() => {
    if (!emblaApi) return;
    emblaApi.reInit(emblaOptions);
    emblaApi.scrollTo(0, true);
  }, [accountSignature, emblaApi, emblaOptions]);

  useEffect(() => {
    if (!emblaApi) return;

    const frame = requestAnimationFrame(syncCarouselState);
    emblaApi.on("init", syncCarouselState);
    emblaApi.on("reInit", syncCarouselState);
    emblaApi.on("select", syncCarouselState);
    emblaApi.on("slidesInView", syncCarouselState);
    emblaApi.on("scroll", syncCarouselState);
    emblaApi.on("settle", syncCarouselState);

    return () => {
      cancelAnimationFrame(frame);
      emblaApi.off("init", syncCarouselState);
      emblaApi.off("reInit", syncCarouselState);
      emblaApi.off("select", syncCarouselState);
      emblaApi.off("slidesInView", syncCarouselState);
      emblaApi.off("scroll", syncCarouselState);
      emblaApi.off("settle", syncCarouselState);
    };
  }, [emblaApi, syncCarouselState]);

  useEffect(() => {
    if (!emblaApi || selectedAccountId === "all") return;
    const selectedIndex = sortedAccounts.findIndex((a) => a.id === selectedAccountId);
    if (selectedIndex < 0) return;

    const frame = requestAnimationFrame(() => {
      const viewportEl = emblaApi.rootNode();
      const slideEl = emblaApi.slideNodes()[selectedIndex];
      if (!viewportEl || !slideEl) return;

      const viewportRect = viewportEl.getBoundingClientRect();
      const slideRect = slideEl.getBoundingClientRect();
      const progress = emblaApi.scrollProgress();
      const hasOverflow = emblaApi.scrollSnapList().length > 1;
      const leftFaded = emblaApi.canScrollPrev() || (hasOverflow && progress > 0.005);
      const rightFaded = emblaApi.canScrollNext() || (hasOverflow && progress < 0.995);

      const safeLeft = leftFaded ? 48 : 4;
      const safeRight = rightFaded ? 48 : 4;

      const alreadyClearInView =
        slideRect.left >= viewportRect.left + safeLeft &&
        slideRect.right <= viewportRect.right - safeRight;
      if (alreadyClearInView) return;

      const stride = Math.max(1, slideRect.width + 12);
      const visibleSlots = Math.max(1, Math.floor(viewportRect.width / stride));
      const maxSnap = Math.max(0, emblaApi.scrollSnapList().length - 1);

      let targetSnap: number;
      if (slideRect.left < viewportRect.left + safeLeft) {
        targetSnap = selectedIndex > 0 && visibleSlots >= 2 ? selectedIndex - 1 : selectedIndex;
      } else {
        targetSnap =
          visibleSlots >= 3
            ? Math.max(0, selectedIndex - (visibleSlots - 2))
            : Math.max(0, selectedIndex - (visibleSlots - 1));
      }

      emblaApi.scrollTo(Math.min(targetSnap, maxSnap), Boolean(reduceMotion));
    });

    return () => cancelAnimationFrame(frame);
  }, [emblaApi, reduceMotion, selectedAccountId, sortedAccounts]);

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    pointerDownRef.current = { active: true, startX: e.clientX, moved: false };
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = pointerDownRef.current;
    if (!p.active || p.moved) return;
    if (Math.abs(e.clientX - p.startX) >= DRAG_INTENT_PX) {
      p.moved = true;
      setIsDragging(true);
    }
  };

  const handleViewportPointerEnd = () => {
    if (!pointerDownRef.current.active) return;
    pointerDownRef.current.active = false;
    setIsDragging(false);
    window.setTimeout(() => {
      pointerDownRef.current.moved = false;
    }, 0);
  };

  const hasOverflow = canScrollPrev || canScrollNext;

  return (
    <section aria-label="Account strip" className="relative flex flex-col gap-2">
      <div className="flex h-6 items-center justify-between px-0.5 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <GripHorizontal className="size-3.5 text-muted-foreground/80" />
          {sortedAccounts.length} {sortedAccounts.length === 1 ? "account" : "accounts"} · Sorted by
          sync issues
        </span>
        {hasOverflow && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Scroll accounts left"
              disabled={!canScrollPrev}
              onClick={() => emblaApi?.scrollPrev()}
              className={cn(
                "flex size-6 items-center justify-center rounded-md border border-border bg-background text-foreground transition-[transform,background-color,border-color] duration-150 ease-(--ease-out) disabled:opacity-35",
                !reduceMotion && "active:scale-[0.95]",
                "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-card",
              )}
            >
              <ChevronLeft className="size-3.5" />
            </button>
            <button
              type="button"
              aria-label="Scroll accounts right"
              disabled={!canScrollNext}
              onClick={() => emblaApi?.scrollNext()}
              className={cn(
                "flex size-6 items-center justify-center rounded-md border border-border bg-background text-foreground transition-[transform,background-color,border-color] duration-150 ease-(--ease-out) disabled:opacity-35",
                !reduceMotion && "active:scale-[0.95]",
                "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-card",
              )}
            >
              <ChevronRight className="size-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="relative">
        {/* Embla Viewport */}
        <div
          ref={emblaRef}
          onPointerDown={handleViewportPointerDown}
          onPointerMove={handleViewportPointerMove}
          onPointerUp={handleViewportPointerEnd}
          onPointerCancel={handleViewportPointerEnd}
          onClickCapture={(e) => {
            if (pointerDownRef.current.moved) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          className={cn("touch-pan-y overflow-hidden select-none", isDragging && "cursor-grabbing")}
        >
          {/* Embla Track */}
          <div className="flex items-stretch gap-3">
            {sortedAccounts.map((acc, index) => {
              const isRendered = index >= visibleRange.start && index <= visibleRange.end;
              const isIncomplete = acc.syncStatus === "incomplete_pull";
              const isSelected = selectedAccountId === acc.id;
              const hasSelection = selectedAccountId !== "all";
              const isInactive = hasSelection && !isSelected;
              const Icon = acc.type === "checking" ? Landmark : CreditCard;
              const gap = Math.max(0, acc.qboForReviewCount - acc.aqqruePulledCount);

              return (
                <div
                  key={acc.id}
                  aria-hidden={!isRendered || undefined}
                  className="w-[320px] shrink-0 sm:w-[376px]"
                >
                  {isRendered ? (
                    <div
                      className={cn(
                        "relative flex h-full min-h-[146px] flex-col justify-between gap-2.5 overflow-hidden rounded-xl border p-3.5 text-left transition-[transform,opacity,filter,border-color,background-color] duration-200 ease-(--ease-out)",
                        !isDragging && !reduceMotion && "active:scale-[0.985]",
                        isInactive &&
                          (isIncomplete
                            ? "opacity-70 saturate-[0.85] [@media(hover:hover)_and_(pointer:fine)]:hover:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:hover:saturate-100"
                            : "opacity-55 saturate-[0.75] [@media(hover:hover)_and_(pointer:fine)]:hover:opacity-90 [@media(hover:hover)_and_(pointer:fine)]:hover:saturate-100"),
                        isIncomplete
                          ? isSelected
                            ? "border-amber-500/80 bg-gradient-to-br from-amber-500/[0.15] via-amber-400/[0.04] to-background dark:border-amber-400/75 dark:from-amber-500/[0.22] dark:via-amber-500/[0.06] dark:to-background"
                            : "border-amber-400/60 bg-gradient-to-br from-amber-500/[0.06] via-transparent to-card/60 [@media(hover:hover)_and_(pointer:fine)]:hover:border-amber-500/80"
                          : isSelected
                            ? "border-primary/65 bg-gradient-to-br from-primary/[0.14] via-emerald-500/[0.04] to-background dark:from-primary/[0.2] dark:via-emerald-500/[0.06] dark:to-background"
                            : "border-border bg-card/70 [@media(hover:hover)_and_(pointer:fine)]:hover:border-border-strong [@media(hover:hover)_and_(pointer:fine)]:hover:bg-card",
                      )}
                    >
                      {/* Top gradient hairline indicator (opacity-only transition) */}
                      <div
                        aria-hidden
                        className={cn(
                          "pointer-events-none absolute top-0 right-4 left-4 h-[2px] rounded-full bg-gradient-to-r transition-opacity duration-200 ease-(--ease-out)",
                          isIncomplete
                            ? "from-transparent via-amber-500 to-transparent"
                            : "from-transparent via-primary to-transparent",
                          isSelected ? "opacity-100" : "opacity-0",
                        )}
                      />

                      {/* Full-card accessible hit target */}
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        aria-label={`${isSelected ? "Clear filter for" : "Filter feed by"} ${acc.name} ${acc.mask}`}
                        onClick={() => onSelectAccount(isSelected ? "all" : acc.id)}
                        className={cn(
                          "absolute inset-0 z-0 rounded-xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
                          isDragging ? "cursor-grabbing" : "cursor-pointer",
                        )}
                      />

                      {/* Card Header */}
                      <div className="pointer-events-none relative z-10 flex w-full items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={cn(
                              "flex size-8 shrink-0 items-center justify-center rounded-lg border text-xs transition-colors duration-200",
                              isSelected
                                ? isIncomplete
                                  ? "border-amber-500/40 bg-gradient-to-br from-amber-500/25 to-amber-500/10 text-amber-800 dark:text-amber-200"
                                  : "border-primary/40 bg-gradient-to-br from-primary/25 to-primary/10 text-primary"
                                : isIncomplete
                                  ? "border-amber-300/80 bg-amber-100/80 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                  : "border-border bg-background text-muted-foreground",
                            )}
                          >
                            <Icon className="size-3.5" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              {isSelected && (
                                <span
                                  aria-hidden
                                  className={cn(
                                    "size-1.5 shrink-0 rounded-full",
                                    isIncomplete ? "bg-amber-500" : "bg-primary",
                                  )}
                                />
                              )}
                              <span className="truncate text-xs font-semibold text-foreground">
                                {acc.name}
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                              <span className="font-mono">{acc.mask}</span>
                              <span>·</span>
                              <span className="truncate">
                                <RelativeTime value={acc.lastCheckedAt} />
                              </span>
                            </div>
                          </div>
                        </div>

                        {isIncomplete ? (
                          <AnimatedBadge status="warning" size="sm">
                            {acc.aqqruePulledCount}/{acc.qboForReviewCount} Pulled
                          </AnimatedBadge>
                        ) : acc.syncStatus === "no_new_rows" ? (
                          <AnimatedBadge status="neutral" size="sm">
                            No new rows
                          </AnimatedBadge>
                        ) : (
                          <AnimatedBadge status="success" size="sm">
                            In sync
                          </AnimatedBadge>
                        )}
                      </div>

                      {/* Middle Metric Comparison Row */}
                      <div className="pointer-events-none relative z-10 flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/70 px-2.5 py-1.5 text-xs tabular-nums">
                        <div className="pointer-events-auto flex items-center gap-2">
                          <Tooltip>
                            <TooltipTrigger>
                              <span className="inline-flex items-center gap-1 text-muted-foreground">
                                QBO{" "}
                                <NumberTicker
                                  value={acc.qboForReviewCount}
                                  duration={0.45}
                                  className="font-semibold text-foreground"
                                />
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>
                              Rows currently visible in QuickBooks Online &ldquo;For Review&rdquo;
                            </TooltipContent>
                          </Tooltip>
                          <span className="text-border-strong">/</span>
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 font-medium",
                              isIncomplete
                                ? "text-amber-700 dark:text-amber-400"
                                : "text-emerald-700 dark:text-emerald-400",
                            )}
                          >
                            Aqqrue{" "}
                            <NumberTicker
                              value={acc.aqqruePulledCount}
                              duration={0.55}
                              className="font-semibold"
                            />
                          </span>
                        </div>

                        {isIncomplete ? (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                            -{gap} missing
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-muted-foreground">
                            100% matched
                          </span>
                        )}
                      </div>

                      {/* Footer Action / Status Row */}
                      <div className="pointer-events-none relative z-10 flex items-center justify-between gap-2">
                        {isIncomplete ? (
                          <>
                            <span className="flex min-w-0 items-center gap-1 text-[11px] text-amber-800 dark:text-amber-300">
                              <AlertTriangle className="size-3 shrink-0" />
                              <span className="truncate">
                                {isSelected
                                  ? "Filtering feed & Kanban"
                                  : (acc.faultReason ?? "Sync pull stopped early")}
                              </span>
                            </span>
                            <div className="pointer-events-auto relative z-10 shrink-0">
                              <RefreshButton
                                onRefresh={() => onRetryAccountPull(acc.id)}
                                labels={{
                                  refresh: "Retry (Keep Edits)",
                                  refreshing: `Pulling ${Math.max(1, gap)}...`,
                                  updated: `${acc.qboForReviewCount}/${acc.qboForReviewCount} Synced`,
                                }}
                                className="h-7 min-w-[150px] justify-center rounded-full bg-amber-600 px-3 text-[11px] font-semibold text-white hover:bg-amber-700"
                              />
                            </div>
                          </>
                        ) : (
                          <>
                            <span className="text-[11px] text-muted-foreground">
                              {isSelected
                                ? "Showing rows for this account"
                                : "Click card to filter"}
                            </span>
                            {isSelected && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-primary/20 to-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-primary">
                                <CheckCircle2 className="size-3" />
                                Active filter
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="h-full min-h-[146px] rounded-xl border border-border/50 bg-card/30" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Left & Right opacity-only edge blend fades (z-20 sits cleanly above card layers) */}
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute top-0 bottom-0 left-0 z-20 w-14 bg-gradient-to-r from-background via-background/85 to-transparent transition-opacity duration-150 ease-(--ease-out)",
            canScrollPrev ? "opacity-100" : "opacity-0",
          )}
        />
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute top-0 right-0 bottom-0 z-20 w-14 bg-gradient-to-l from-background via-background/85 to-transparent transition-opacity duration-150 ease-(--ease-out)",
            canScrollNext ? "opacity-100" : "opacity-0",
          )}
        />
      </div>
    </section>
  );
}
