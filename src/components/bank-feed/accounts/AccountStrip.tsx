"use client";

import { ChevronLeft, ChevronRight, GripHorizontal, type LucideIcon } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useState } from "react";
import type { Account } from "@/lib/api";
import { isIncomplete } from "@/lib/bank-feed/account";
import { ALL_ACCOUNTS } from "@/lib/bank-feed/place";
import { cn } from "@/lib/utils";
import { AccountCard } from "./AccountCard";
import { useAccountCarousel } from "./use-account-carousel";
import { useDragIntent } from "./use-drag-intent";

interface AccountStripProps {
  accounts: Account[];
  selectedAccountId: string;
  onSelectAccount: (accountId: string) => void;
}

export function AccountStrip({ accounts, selectedAccountId, onSelectAccount }: AccountStripProps) {
  // Accounts with sync issues come first, as of when the strip opened. A recovered account keeps
  // its place: moving it would slide another card's Retry button under the pointer.
  const [issuesFirst] = useState(() => new Set(accounts.filter(isIncomplete).map((a) => a.id)));
  const sortedAccounts = accounts.toSorted(
    (a, b) => Number(issuesFirst.has(b.id)) - Number(issuesFirst.has(a.id)),
  );

  const carousel = useAccountCarousel(
    sortedAccounts.map((account) => account.id),
    selectedAccountId,
  );
  const { canScrollPrev, canScrollNext } = carousel;
  const { isDragging, handlers } = useDragIntent();

  return (
    <section aria-label="Account strip" className="relative flex flex-col gap-2">
      <div className="flex h-6 items-center justify-between px-0.5 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <GripHorizontal className="size-3.5 text-muted-foreground/80" />
          {accounts.length} {accounts.length === 1 ? "account" : "accounts"} · Sorted by sync issues
        </span>
        {(canScrollPrev || canScrollNext) && (
          <div className="flex items-center gap-1">
            <ScrollButton
              label="Scroll accounts left"
              Icon={ChevronLeft}
              disabled={!canScrollPrev}
              onClick={carousel.scrollPrev}
            />
            <ScrollButton
              label="Scroll accounts right"
              Icon={ChevronRight}
              disabled={!canScrollNext}
              onClick={carousel.scrollNext}
            />
          </div>
        )}
      </div>

      <div className="relative">
        <div
          ref={carousel.viewportRef}
          {...handlers}
          className={cn("touch-pan-y overflow-hidden select-none", isDragging && "cursor-grabbing")}
        >
          <div className="flex items-stretch gap-3">
            {sortedAccounts.map((account, index) => {
              const isRendered = carousel.isRendered(index);
              const isSelected = selectedAccountId === account.id;
              return (
                <div
                  key={account.id}
                  aria-hidden={!isRendered || undefined}
                  className="w-[320px] shrink-0 sm:w-[376px]"
                >
                  {isRendered ? (
                    <AccountCard
                      account={account}
                      selected={isSelected}
                      dimmed={!isSelected && selectedAccountId !== ALL_ACCOUNTS}
                      dragging={isDragging}
                      onToggle={() => onSelectAccount(isSelected ? ALL_ACCOUNTS : account.id)}
                    />
                  ) : (
                    <div className="h-full min-h-[146px] rounded-xl border border-border/50 bg-card/30" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <EdgeFade className="left-0 bg-gradient-to-r" visible={canScrollPrev} />
        <EdgeFade className="right-0 bg-gradient-to-l" visible={canScrollNext} />
      </div>
    </section>
  );
}

function ScrollButton({
  label,
  Icon,
  disabled,
  onClick,
}: {
  label: string;
  Icon: LucideIcon;
  disabled: boolean;
  onClick: () => void;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex size-6 items-center justify-center rounded-md border border-border bg-background text-foreground transition-[transform,background-color,border-color] duration-150 ease-(--ease-out) disabled:opacity-35 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-card",
        !reduceMotion && "active:scale-[0.95]",
      )}
    >
      <Icon className="size-3.5" />
    </button>
  );
}

/** Blends cards into the background where there are more to scroll to. Sits above the cards. */
function EdgeFade({ className, visible }: { className: string; visible: boolean }) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute top-0 bottom-0 z-20 w-14 from-background via-background/85 to-transparent transition-opacity duration-150 ease-(--ease-out)",
        className,
        visible ? "opacity-100" : "opacity-0",
      )}
    />
  );
}
