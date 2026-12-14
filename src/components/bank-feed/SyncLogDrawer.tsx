"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  Database,
  type LucideIcon,
  UserRound,
  X,
} from "lucide-react";
import { useState } from "react";
import { Drawer } from "@/components/motion/drawer";
import type { Account, ClientSummary, SyncLog } from "@/lib/api";
import { cn } from "@/lib/utils";
import { QboCheckStatus, Readiness } from "@/lib/bank-feed/enums";
import { formatSignedMoney } from "@/lib/bank-feed/money";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { SkeletonText } from "@/components/shared/Skeleton";
import { AccountRowsSkeleton, EntryRowsSkeleton, LogEntriesSkeleton } from "./skeletons";
import type { FeedRow } from "@/lib/bank-feed/feed-row";

/** Approving a batch can clear dozens at once, which would push the activity out of sight. */
const CLEARED_PREVIEW = 4;

const ACTORS: Record<SyncLog["actor"], { icon: LucideIcon; label: string; className: string }> = {
  fault: { icon: AlertTriangle, label: "Problem", className: "text-amber-600" },
  qbo_api: { icon: CheckCircle2, label: "QuickBooks", className: "text-primary" },
  accountant: { icon: UserRound, label: "Accountant or client", className: "text-foreground" },
  aqqrue_sync: { icon: Clock, label: "Aqqrue", className: "text-muted-foreground" },
};

interface SyncLogDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Opens the row in the inspector, where it can be finished or undone. */
  onOpenTransactionDrawer: (transactionId: string) => void;
  clientName: string;
  accounts: Account[];
  transactions: FeedRow[];
  logs: SyncLog[];
  stats: ClientSummary["stats"] | undefined;
  loading: boolean;
  logsLoading: boolean;
}

export function SyncLogDrawer(props: SyncLogDrawerProps) {
  const { open, onOpenChange, clientName } = props;
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      side="right"
      ariaLabel="QuickBooks sync log"
      className="w-full max-w-[540px] overflow-hidden p-0"
    >
      <div className="flex h-full flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-border bg-card/60 px-6 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <Database className="size-4 shrink-0 text-primary" />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-foreground">QuickBooks Sync Log</h2>
              <p className="h-[1lh] truncate text-[11px] text-muted-foreground">{clientName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close sync log"
            className="flex size-8 shrink-0 press items-center justify-center rounded-lg border border-border bg-background text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
        <SyncLogContent {...props} />
      </div>
    </Drawer>
  );
}

function SyncLogContent({
  onOpenTransactionDrawer,
  accounts,
  transactions,
  logs,
  stats,
  loading,
  logsLoading,
}: SyncLogDrawerProps) {
  const [showAllCleared, setShowAllCleared] = useState(false);

  const stuck = transactions.filter((t) => t.readiness === Readiness.MatchPending);
  const cleared = transactions.filter((t) => t.qboBankRowCleared);
  const shownCleared = showAllCleared ? cleared : cleared.slice(0, CLEARED_PREVIEW);
  const missing = (a: Account) => Math.max(0, a.qboForReviewCount - a.aqqruePulledCount);
  const pulled = accounts.reduce((sum, a) => sum + a.aqqruePulledCount, 0);
  const expected = accounts.reduce((sum, a) => sum + a.qboForReviewCount, 0);
  const sortedAccounts = accounts.toSorted((a, b) => missing(b) - missing(a));

  // Until the client's summary arrives, expect a couple, so what's below doesn't get pushed down.
  const stuckCount = loading ? (stats?.qboFaultCount ?? 2) : stuck.length;
  const clearedCount = loading ? (stats?.clearedCount ?? CLEARED_PREVIEW) : cleared.length;

  return (
    <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5" data-drawer-no-drag>
      {stuckCount > 0 && (
        <Section
          title="In QuickBooks, not cleared yet"
          value={stuckCount}
          loading={loading}
          tone="amber"
        >
          {loading ? (
            <EntryRowsSkeleton count={stuckCount} />
          ) : (
            stuck.map((t) => (
              <EntryRow
                key={t.id}
                transaction={t}
                detail={
                  t.qboCheckStatus === QboCheckStatus.UnconfirmedTimeout
                    ? "Created. QuickBooks didn't confirm it cleared."
                    : "Created. The bank row still needs matching."
                }
                onOpen={onOpenTransactionDrawer}
              />
            ))
          )}
        </Section>
      )}

      <Section
        title="Rows pulled from QuickBooks"
        value={`${pulled} of ${expected}`}
        loading={loading}
      >
        {loading ? (
          <AccountRowsSkeleton count={stats?.accountCount} />
        ) : (
          sortedAccounts.map((account) => (
            <div
              key={account.id}
              className="flex items-center gap-2 px-3.5 py-2 text-xs tabular-nums"
            >
              <span className="truncate font-medium text-foreground">{account.name}</span>
              <span className="shrink-0 text-[11px] text-muted-foreground">{account.mask}</span>
              <span className="ml-auto shrink-0 text-muted-foreground">
                {missing(account) > 0 && (
                  <span className="mr-2 font-semibold text-amber-700 dark:text-amber-400">
                    {missing(account)} missing
                  </span>
                )}
                {account.aqqruePulledCount} of {account.qboForReviewCount}
              </span>
            </div>
          ))
        )}
      </Section>

      <Section title="Cleared in QuickBooks" value={clearedCount} loading={loading}>
        {clearedCount === 0 ? (
          <Empty>Approved rows appear here once QuickBooks confirms them.</Empty>
        ) : loading ? (
          <EntryRowsSkeleton count={Math.min(clearedCount, CLEARED_PREVIEW)} />
        ) : (
          shownCleared.map((t) => (
            <EntryRow key={t.id} transaction={t} onOpen={onOpenTransactionDrawer} />
          ))
        )}
        {clearedCount > CLEARED_PREVIEW && (
          <button
            type="button"
            disabled={loading}
            aria-expanded={showAllCleared}
            onClick={() => setShowAllCleared((all) => !all)}
            className="w-full rounded-b-xl px-3.5 py-2 text-left text-xs font-medium text-primary transition-colors duration-150 active:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:bg-card"
          >
            {showAllCleared ? "Show fewer" : `Show all ${clearedCount}`}
          </button>
        )}
      </Section>

      <Section title="Activity" loading={logsLoading}>
        {logsLoading && <LogEntriesSkeleton />}
        {!logsLoading && logs.length === 0 && (
          <Empty>Nothing yet. Pulls, approvals and undos are recorded here.</Empty>
        )}
        {logs.map((log) => {
          const { icon: Icon, label, className } = ACTORS[log.actor];
          return (
            <div key={log.id} className="flex items-start gap-2.5 px-3.5 py-2.5 text-xs">
              <Icon aria-hidden className={cn("mt-px size-3.5 shrink-0", className)} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 font-semibold text-pretty break-words text-foreground">
                    <span className="sr-only">{label}: </span>
                    {log.title}
                  </p>
                  <span
                    title={new Date(log.timestamp).toLocaleString()}
                    className="shrink-0 text-[10px] text-muted-foreground tabular-nums"
                  >
                    <RelativeTime value={log.timestamp} />
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed break-words text-muted-foreground">
                  {log.detail}
                </p>
              </div>
            </div>
          );
        })}
      </Section>
    </div>
  );
}

function Section({
  title,
  value,
  loading,
  tone = "neutral",
  children,
}: {
  title: string;
  value?: React.ReactNode;
  loading: boolean;
  tone?: "neutral" | "amber";
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex h-[1lh] items-center justify-between gap-3 text-xs">
        <h3 className="font-semibold text-foreground">{title}</h3>
        <span className="text-muted-foreground tabular-nums">
          {loading ? value !== undefined && <SkeletonText className="w-12" /> : value}
        </span>
      </div>
      <div
        aria-busy={loading}
        className={cn(
          "mt-2 divide-y rounded-xl border",
          tone === "amber"
            ? "divide-amber-300/60 border-amber-300 bg-amber-50/60 dark:divide-amber-900 dark:border-amber-900 dark:bg-amber-950/20"
            : "divide-border border-border bg-background",
          loading && "shimmer",
        )}
      >
        {children}
      </div>
    </section>
  );
}

function EntryRow({
  transaction,
  detail,
  onOpen,
}: {
  transaction: FeedRow;
  detail?: string;
  onOpen: (transactionId: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(transaction.id)}
      className="flex w-full items-center gap-3 px-3.5 py-2 text-left text-xs transition-colors duration-150 first:rounded-t-xl last:rounded-b-xl active:bg-foreground/[0.06] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-foreground/[0.03]"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-foreground">
          {transaction.cleanMerchant}
        </span>
        <span className="block truncate text-[11px] text-muted-foreground">
          {transaction.qboEntryId}
          {detail && ` · ${detail}`}
        </span>
      </span>
      <span className="shrink-0 font-medium text-foreground tabular-nums">
        {formatSignedMoney(transaction.amount)}
      </span>
      <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
    </button>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-3.5 py-3 text-[11px] text-muted-foreground">{children}</p>;
}
