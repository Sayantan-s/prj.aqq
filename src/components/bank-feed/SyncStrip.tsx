"use client";

import { AlertTriangle, CheckCircle2, CreditCard, Landmark } from "lucide-react";
import { AnimatedBadge } from "@/components/motion/animated-badge";
import { NumberTicker } from "@/components/motion/number-ticker";
import { RefreshButton } from "@/components/motion/refresh-button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/motion/tooltip";
import type { BankAccount } from "@/lib/types";
import { cn } from "@/lib/utils";

interface SyncStripProps {
  accounts: BankAccount[];
  selectedAccountId: string | "all";
  onSelectAccount: (accountId: string | "all") => void;
  onRetryAccountPull: (accountId: string) => Promise<void>;
}

export function SyncStrip({
  accounts,
  selectedAccountId,
  onSelectAccount,
  onRetryAccountPull,
}: SyncStripProps) {
  return (
    <section
      aria-label="Connected account sync status"
      className={cn(
        "grid grid-cols-1 gap-2.5",
        accounts.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3",
      )}
    >
      {accounts.map((acc) => {
        const isIncomplete = acc.syncStatus === "incomplete_pull";
        const isSelected = selectedAccountId === acc.id;
        const Icon = acc.type === "checking" ? Landmark : CreditCard;

        return (
          <div
            key={acc.id}
            className={cn(
              "flex flex-col justify-between gap-2.5 rounded-xl border p-3.5 text-left transition-[border-color,background-color] duration-200 ease-(--ease-out)",
              isIncomplete
                ? "border-amber-400/70 bg-amber-50/70 dark:bg-amber-950/20"
                : isSelected
                  ? "border-primary bg-primary/[0.04] ring-1 ring-primary/30"
                  : "border-border bg-card/70 hover:border-border-strong hover:bg-card",
            )}
          >
            <button
              type="button"
              onClick={() => onSelectAccount(isSelected ? "all" : acc.id)}
              className="flex w-full items-start justify-between gap-2 text-left"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-lg border text-xs",
                    isIncomplete
                      ? "border-amber-300 bg-amber-100 text-amber-800"
                      : "border-border bg-background text-muted-foreground",
                  )}
                >
                  <Icon className="size-3.5" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-foreground">
                      {acc.name}
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">{acc.mask}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">Checked {acc.lastCheckedAt}</p>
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
            </button>

            <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-2">
              <div className="flex items-center gap-2 text-xs tabular-nums">
                <Tooltip>
                  <TooltipTrigger>
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      QBO:{" "}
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
                <span className="text-border-strong">|</span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 font-medium",
                    isIncomplete
                      ? "text-amber-700 dark:text-amber-400"
                      : "text-emerald-700 dark:text-emerald-400",
                  )}
                >
                  Aqqrue:{" "}
                  <NumberTicker
                    value={acc.aqqruePulledCount}
                    duration={0.55}
                    className="font-semibold"
                  />
                </span>
              </div>

              {isIncomplete ? (
                <RefreshButton
                  onRefresh={() => onRetryAccountPull(acc.id)}
                  labels={{
                    refresh: "Retry (Keep Edits)",
                    refreshing: `Pulling ${Math.max(1, acc.qboForReviewCount - acc.aqqruePulledCount)}...`,
                    updated: `${acc.qboForReviewCount}/${acc.qboForReviewCount} Synced`,
                  }}
                  className="h-7 rounded-full bg-amber-600 px-3 text-[11px] font-semibold text-white hover:bg-amber-700"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectAccount(isSelected ? "all" : acc.id)}
                  className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                >
                  {isSelected ? (
                    <>
                      <CheckCircle2 className="size-3 text-primary" />
                      Filtered
                    </>
                  ) : (
                    "Filter feed"
                  )}
                </button>
              )}
            </div>

            {isIncomplete && acc.faultReason && (
              <p className="flex items-start gap-1.5 rounded-lg bg-amber-100/80 px-2.5 py-1.5 text-[11px] leading-snug text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                <span>{acc.faultReason}</span>
              </p>
            )}
          </div>
        );
      })}
    </section>
  );
}
