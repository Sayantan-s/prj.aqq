"use client";

import { AlertTriangle, CheckCircle2, Clock, Database, X } from "lucide-react";
import { AnimatedBadge } from "@/components/motion/animated-badge";
import { Drawer } from "@/components/motion/drawer";
import type { Account, ClientSummary, SyncLog } from "@/lib/api";
import { cn } from "@/lib/utils";
import { formatSignedMoney } from "./format";
import { RelativeTime } from "./relative-time";
import { SkeletonBlock, SkeletonText } from "./Skeleton";
import { BalanceRowsSkeleton, LogEntriesSkeleton } from "./skeletons";
import type { FeedRow } from "./types";

interface SyncLogDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientName: string;
  accounts: Account[];
  transactions: FeedRow[];
  logs: SyncLog[];
  stats: ClientSummary["stats"] | undefined;
  loading: boolean;
  logsLoading: boolean;
}

export function SyncLogDrawer({
  open,
  onOpenChange,
  clientName,
  accounts,
  transactions,
  logs,
  stats,
  loading,
  logsLoading,
}: SyncLogDrawerProps) {
  // Until the client's summary arrives, expect a couple, so the log below doesn't get pushed down.
  const faultCount = stats?.qboFaultCount ?? 2;
  const forReview = transactions.filter((t) => !t.qboBankRowCleared);
  const categorized = transactions.filter((t) => t.qboBankRowCleared);
  const partialFaults = transactions.filter((t) => t.readiness === "partial_qbo_match_pending");

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      side="right"
      ariaLabel="QuickBooks sync log and mirror"
      className="w-full max-w-[540px] overflow-hidden p-0"
    >
      <div className="flex h-full flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-border bg-card/60 px-6 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <Database className="size-4 shrink-0 text-primary" />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-foreground">
                QuickBooks Sync Log &amp; State {clientName && `(${clientName})`}
              </h2>
              <p className="truncate text-[11px] text-muted-foreground">
                Live verification of QBO &ldquo;For Review&rdquo; vs. &ldquo;Categorized&rdquo;
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close sync log"
            className="flex size-8 shrink-0 press items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5" data-drawer-no-drag>
          {/* Two-Bucket QBO Summary */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-card/50 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase">
                  QBO: For Review
                </span>
                {loading ? (
                  <SkeletonBlock className="h-6 w-11 rounded-full" />
                ) : (
                  <AnimatedBadge status="neutral" size="sm">
                    {forReview.length}
                  </AnimatedBadge>
                )}
              </div>
              <div className={cn("mt-2.5 space-y-1.5", loading && "shimmer")} aria-busy={loading}>
                {loading ? (
                  <BalanceRowsSkeleton count={stats?.accountCount} />
                ) : (
                  accounts.map((acc) => (
                    <div
                      key={acc.id}
                      className="flex items-center justify-between rounded-md bg-background px-2 py-1 text-[11px]"
                    >
                      <span className="truncate text-foreground">{acc.name.split(" ")[0]}</span>
                      <span className="font-mono font-semibold text-muted-foreground">
                        {acc.aqqruePulledCount}/{acc.qboForReviewCount}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl border border-emerald-300 bg-emerald-50/40 p-3.5 dark:border-emerald-900 dark:bg-emerald-950/20">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-emerald-800 uppercase dark:text-emerald-300">
                  QBO: Categorized
                </span>
                {loading ? (
                  <SkeletonBlock className="h-6 w-11 rounded-full" />
                ) : (
                  <AnimatedBadge status="success" size="sm">
                    {categorized.length}
                  </AnimatedBadge>
                )}
              </div>
              <div className="mt-2.5 max-h-32 space-y-1.5 overflow-y-auto">
                {loading ? (
                  <BalanceRowsSkeleton count={2} />
                ) : categorized.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground">
                    Approved items appear here once QBO confirms clearing.
                  </p>
                ) : (
                  categorized.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-md bg-background px-2 py-1 text-[11px]"
                    >
                      <span className="truncate font-medium text-foreground">
                        {t.cleanMerchant}
                      </span>
                      <span className="font-mono text-[10px] text-primary">{t.qboEntryId}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {loading && faultCount > 0 && (
            <div className="shimmer rounded-xl border border-border p-3.5 text-xs">
              <SkeletonText className="w-48" />
              {Array.from({ length: faultCount }, (_, fault) => (
                <div key={fault} className="mt-1 text-[11px]">
                  <SkeletonText className="w-40" />
                  <SkeletonText className="w-4/5" />
                </div>
              ))}
            </div>
          )}

          {partialFaults.length > 0 && (
            <div className="rounded-xl border border-amber-400 bg-amber-50/70 p-3.5 text-xs dark:bg-amber-950/20">
              <p className="font-semibold text-amber-900 dark:text-amber-200">
                Stuck Between API &amp; Feed ({partialFaults.length})
              </p>
              {partialFaults.map((t) => (
                <div key={t.id} className="mt-1 text-[11px] text-amber-800 dark:text-amber-300">
                  <p className="truncate font-medium">
                    {t.cleanMerchant} ({formatSignedMoney(t.amount)})
                  </p>
                  <p className="truncate">
                    {t.qboEntryId} created in ledger, bank row match pending.
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Chronological Audit Log */}
          <div>
            <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              Sync &amp; Audit Events
            </h3>
            <div
              aria-busy={logsLoading}
              className={cn(
                "mt-2 divide-y divide-border rounded-xl border border-border bg-background",
                logsLoading && "shimmer",
              )}
            >
              {logsLoading && <LogEntriesSkeleton />}
              {logs.map((log) => (
                <div key={log.id} className="flex items-start gap-2.5 px-3.5 py-2.5 text-xs">
                  {log.actor === "fault" ? (
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
                  ) : log.actor === "qbo_api" ? (
                    <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  ) : (
                    <Clock className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{log.title}</span>
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        <RelativeTime value={log.timestamp} />
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                      {log.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Drawer>
  );
}
