"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { RefreshButton } from "@/components/motion/refresh-button";
import { RelativeTime } from "@/components/shared/RelativeTime";
import type { Account } from "@/lib/api";
import { isIncomplete, missingRowCount } from "@/lib/bank-feed/account";
import { cn } from "@/lib/utils";
import { useBankFeedActions } from "../bank-feed-actions";
import { AccountCardHeader } from "./AccountCardHeader";
import { AccountCounts } from "./AccountCounts";

interface AccountCardProps {
  account: Account;
  selected: boolean;
  /** Another account is selected. */
  dimmed: boolean;
  dragging: boolean;
  onToggle: () => void;
}

const FRAMES = {
  incomplete: {
    idle: "border-amber-400/60 bg-gradient-to-br from-amber-500/[0.06] via-transparent to-card/60 [@media(hover:hover)_and_(pointer:fine)]:hover:border-amber-500/80",
    selected:
      "border-amber-500/80 bg-gradient-to-br from-amber-500/[0.15] via-amber-400/[0.04] to-background dark:border-amber-400/75 dark:from-amber-500/[0.22] dark:via-amber-500/[0.06] dark:to-background",
    dimmed:
      "opacity-70 saturate-[0.85] [@media(hover:hover)_and_(pointer:fine)]:hover:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:hover:saturate-100",
    hairline: "from-transparent via-amber-500 to-transparent",
  },
  synced: {
    idle: "border-border bg-card/70 [@media(hover:hover)_and_(pointer:fine)]:hover:border-border-strong [@media(hover:hover)_and_(pointer:fine)]:hover:bg-card",
    selected:
      "border-primary/65 bg-gradient-to-br from-primary/[0.14] via-emerald-500/[0.04] to-background dark:from-primary/[0.2] dark:via-emerald-500/[0.06] dark:to-background",
    dimmed:
      "opacity-55 saturate-[0.75] [@media(hover:hover)_and_(pointer:fine)]:hover:opacity-90 [@media(hover:hover)_and_(pointer:fine)]:hover:saturate-100",
    hairline: "from-transparent via-primary to-transparent",
  },
};

/** One account's sync health. Clicking it filters the feed to that account. */
export function AccountCard({ account, selected, dimmed, dragging, onToggle }: AccountCardProps) {
  const reduceMotion = useReducedMotion();
  const incomplete = isIncomplete(account);
  const frame = incomplete ? FRAMES.incomplete : FRAMES.synced;

  return (
    <div
      className={cn(
        "relative flex h-full min-h-[146px] flex-col justify-between gap-2.5 overflow-hidden rounded-xl border p-3.5 text-left transition-[transform,opacity,filter,border-color,background-color] duration-200 ease-(--ease-out)",
        !dragging && !reduceMotion && "active:scale-[0.985]",
        dimmed && frame.dimmed,
        selected ? frame.selected : frame.idle,
      )}
    >
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-0 right-4 left-4 h-[2px] rounded-full bg-gradient-to-r transition-opacity duration-200 ease-(--ease-out)",
          frame.hairline,
          selected ? "opacity-100" : "opacity-0",
        )}
      />

      {/* Covers the whole card. The content above it lets clicks through, except its controls. */}
      <button
        type="button"
        aria-pressed={selected}
        aria-label={`${selected ? "Clear filter for" : "Filter feed by"} ${account.name} ${account.mask}`}
        onClick={onToggle}
        className={cn(
          "absolute inset-0 z-0 rounded-xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
          dragging ? "cursor-grabbing" : "cursor-pointer",
        )}
      />

      <AccountCardHeader account={account} selected={selected} />
      <AccountCounts account={account} />
      <div className="pointer-events-none relative z-10 flex items-center justify-between gap-2">
        {incomplete ? (
          <PullRecovery account={account} />
        ) : (
          <>
            <span className="text-[11px] text-muted-foreground">
              Last checked <RelativeTime value={account.lastCheckedAt} />
            </span>
            {selected && (
              <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-primary/20 to-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-primary">
                <CheckCircle2 className="size-3" />
                Active filter
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** Why the last pull stopped, and a way to fetch what it missed. */
function PullRecovery({ account }: { account: Account }) {
  const { pullAccount } = useBankFeedActions();
  const expected = account.qboForReviewCount;
  return (
    <>
      <span className="flex min-w-0 items-center gap-1 text-[11px] text-amber-800 dark:text-amber-300">
        <AlertTriangle className="size-3 shrink-0" />
        <span className="truncate">{account.faultReason ?? "Sync pull stopped early"}</span>
      </span>
      <div className="pointer-events-auto relative z-10 shrink-0">
        <RefreshButton
          onRefresh={() => pullAccount(account.id)}
          labels={{
            refresh: "Retry (Keep Edits)",
            refreshing: `Pulling ${Math.max(1, missingRowCount(account))}...`,
            updated: `${expected}/${expected} Synced`,
          }}
          className="h-7 min-w-[150px] justify-center rounded-full bg-amber-600 px-3 text-[11px] font-semibold text-white hover:bg-amber-700"
        />
      </div>
    </>
  );
}
