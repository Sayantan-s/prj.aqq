"use client";

import { ArrowRight, Pencil, Search } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatedBadge } from "@/components/motion/animated-badge";
import { StatefulButton, type ButtonState } from "@/components/motion/button/stateful";
import { Checkbox } from "@/components/motion/checkbox";
import { Input } from "@/components/motion/input";
import { RefreshButton } from "@/components/motion/refresh-button";
import { Table, type TableColumn } from "@/components/motion/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/motion/tabs";
import type { Account } from "@/lib/api";
import { EASE_OUT } from "@/lib/ease";
import { cn } from "@/lib/utils";
import { formatSignedMoney } from "./format";
import { CountSlot, SkeletonBlock, SkeletonText } from "./Skeleton";
import type { FeedRow } from "./types";
import { undoStatus } from "./UndoPanel";

const MAX_SEARCH_LENGTH = 100;

export type TableTab = "all" | "review" | "ready" | "synced";

interface FeedTableProps {
  /** The rows are on their way. The search and filter stay as they were. */
  loading: boolean;
  tab: TableTab;
  onTabChange: (tab: TableTab) => void;
  query: string;
  onQueryChange: (query: string) => void;
  accounts: Account[];
  selectedAccountId: string | "all";
  transactions: FeedRow[];
  selectedTxId: string | null;
  newRowIds?: ReadonlySet<string>;
  justArrivedRowIds?: ReadonlySet<string>;
  batchSyncState: ButtonState;
  onOpenTxDrawer: (txId: string) => void;
  onRetryAccountPull: (accountId: string) => Promise<void>;
  onToggleBulk: (txId: string, checked: boolean) => void;
  onToggleSelectAllReady: (txIds: string[], checked: boolean) => void;
  onApproveBatch: (txIds: string[]) => void;
}

export function FeedTable({
  loading,
  tab: filter,
  onTabChange,
  query,
  onQueryChange,
  accounts,
  selectedAccountId,
  transactions,
  selectedTxId,
  newRowIds,
  justArrivedRowIds,
  batchSyncState,
  onOpenTxDrawer,
  onRetryAccountPull,
  onToggleBulk,
  onToggleSelectAllReady,
  onApproveBatch,
}: FeedTableProps) {
  const reduceMotion = useReducedMotion();
  const [tableHeight, setTableHeight] = useState(440);
  const viewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const next = Math.floor(el.clientHeight);
      if (next > 160) setTableHeight(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const reviewCount = transactions.filter(
    (t) =>
      t.readiness === "needs_choice" ||
      t.readiness === "missing_document" ||
      t.readiness === "waiting_on_client" ||
      t.readiness === "client_replied",
  ).length;
  const readyCount = transactions.filter((t) => t.readiness === "ready").length;
  const syncedCount = transactions.filter(
    (t) =>
      t.readiness === "cleared_in_qbo" ||
      t.readiness === "partial_qbo_match_pending" ||
      t.readiness === "syncing_to_qbo" ||
      t.readiness === "undoing_qbo",
  ).length;

  const filteredTxs = useMemo(() => {
    return transactions.filter((t) => {
      const matchesTab =
        filter === "all"
          ? true
          : filter === "ready"
            ? t.readiness === "ready"
            : filter === "review"
              ? t.readiness === "needs_choice" ||
                t.readiness === "missing_document" ||
                t.readiness === "waiting_on_client" ||
                t.readiness === "client_replied"
              : t.readiness === "cleared_in_qbo" ||
                t.readiness === "partial_qbo_match_pending" ||
                t.readiness === "syncing_to_qbo" ||
                t.readiness === "undoing_qbo";

      if (!matchesTab) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        t.cleanMerchant.toLowerCase().includes(q) ||
        t.bankDescription.toLowerCase().includes(q) ||
        t.proposedCategory.toLowerCase().includes(q)
      );
    });
  }, [filter, query, transactions]);

  const readySelected = useMemo(
    () => transactions.filter((t) => t.readiness === "ready" && t.selectedForBulk),
    [transactions],
  );
  const readyInView = useMemo(
    () => filteredTxs.filter((t) => t.readiness === "ready"),
    [filteredTxs],
  );
  const allReadySelected = readyInView.length > 0 && readyInView.every((t) => t.selectedForBulk);
  const someReadySelected = !allReadySelected && readyInView.some((t) => t.selectedForBulk);

  const accountName = useCallback(
    (id: string) => {
      const a = accounts.find((acc) => acc.id === id);
      return a ? `${a.name.split(" ")[0]} ${a.mask}` : id;
    },
    [accounts],
  );

  const columns = useMemo<TableColumn<FeedRow>[]>(
    () => [
      {
        key: "select",
        skeleton: <SkeletonBlock className="mx-auto size-5 rounded-md" />,
        width: "56px",
        align: "center",
        header: (
          <div className="flex items-center justify-center">
            <Checkbox
              checked={allReadySelected}
              indeterminate={someReadySelected}
              disabled={readyInView.length === 0}
              onCheckedChange={(checked) =>
                onToggleSelectAllReady(
                  readyInView.map((t) => t.id),
                  checked,
                )
              }
              aria-label="Select all ready rows"
            />
          </div>
        ),
        cell: (tx) => {
          const canCheck = tx.readiness === "ready";
          return (
            <div className="flex items-center justify-center" data-row-interactive="true">
              <Checkbox
                checked={tx.selectedForBulk && canCheck}
                disabled={!canCheck}
                onCheckedChange={(checked) => onToggleBulk(tx.id, checked)}
                aria-label={`Select ${tx.cleanMerchant}`}
              />
            </div>
          );
        },
      },
      {
        key: "date",
        skeleton: <SkeletonText className="w-[68px] text-[11px]" />,
        header: "Date",
        width: "116px",
        sortable: true,
        sortValue: (tx) => tx.date,
        cell: (tx) => (
          <span className="font-mono text-[11px] text-muted-foreground">{tx.date}</span>
        ),
      },
      {
        key: "merchant",
        skeleton: (
          <div className="leading-tight">
            <SkeletonText className="w-32 text-xs" />
            <SkeletonText className="mt-0.5 w-52 max-w-full text-[10px]" />
          </div>
        ),
        header: "Merchant / Bank Feed",
        width: "330px",
        sortable: true,
        sortValue: (tx) => tx.cleanMerchant.toLowerCase(),
        cell: (tx) => {
          const isSelected = selectedTxId === tx.id;
          const isNew = newRowIds?.has(tx.id) ?? false;
          const isJustArrived = justArrivedRowIds?.has(tx.id) ?? false;
          return (
            <button
              type="button"
              aria-label={`Inspect ${tx.cleanMerchant}`}
              onClick={() => onOpenTxDrawer(tx.id)}
              className={cn(
                "flex w-full flex-col text-left leading-tight",
                isSelected && "text-primary",
              )}
            >
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs font-semibold text-foreground hover:text-primary hover:underline">
                  {tx.cleanMerchant}
                </span>
                <AnimatePresence initial={isJustArrived}>
                  {isNew && (
                    <motion.span
                      key="new-tag"
                      initial={
                        reduceMotion
                          ? { opacity: 0 }
                          : { opacity: 0, scale: 0.92, filter: "blur(2px)" }
                      }
                      animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                      exit={
                        reduceMotion
                          ? { opacity: 0, transition: { duration: 0.12 } }
                          : {
                              opacity: 0,
                              scale: 0.94,
                              filter: "blur(2px)",
                              transition: { duration: 0.14, ease: EASE_OUT },
                            }
                      }
                      transition={
                        reduceMotion ? { duration: 0.12 } : { duration: 0.2, ease: EASE_OUT }
                      }
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                    >
                      <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" />
                      New
                    </motion.span>
                  )}
                </AnimatePresence>
                {tx.userEdited && (
                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                    <Pencil className="size-2.5" />
                    Edited
                  </span>
                )}
              </div>
              <span className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">
                {tx.bankDescription}
              </span>
            </button>
          );
        },
      },
      {
        key: "account",
        skeleton: <SkeletonText className="w-24 text-[11px]" />,
        header: "Account",
        width: "160px",
        sortable: true,
        sortValue: (tx) => accountName(tx.accountId),
        cell: (tx) => (
          <span className="text-[11px] text-muted-foreground">{accountName(tx.accountId)}</span>
        ),
      },
      {
        key: "amount",
        skeleton: <SkeletonText className="ml-auto w-14 text-xs" />,
        header: "Amount",
        width: "120px",
        align: "right",
        sortable: true,
        sortValue: (tx) => tx.amount,
        cell: (tx) => (
          <span className="text-xs font-semibold text-foreground tabular-nums">
            {formatSignedMoney(tx.amount)}
          </span>
        ),
      },
      {
        key: "proposal",
        skeleton: (
          <div className="flex items-center gap-1.5 text-xs">
            <SkeletonText className="w-28" />
            <SkeletonBlock className="h-[19px] w-9 rounded-full" />
          </div>
        ),
        header: "Proposal & Confidence",
        width: "240px",
        sortable: true,
        sortValue: (tx) => tx.aiConfidence,
        cell: (tx) => (
          <div className="flex items-center gap-1.5 text-xs">
            <span className="truncate text-foreground">
              {tx.proposedAction === "match"
                ? "Match QBO Payment"
                : tx.proposedAction === "split"
                  ? `Split (${tx.splitLines.length} lines)`
                  : tx.proposedCategory}
            </span>
            <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground tabular-nums">
              {tx.aiConfidence}%
            </span>
          </div>
        ),
      },
      {
        key: "readiness",
        skeleton: <SkeletonBlock className="ml-auto h-6 w-24 rounded-full" />,
        header: "Readiness / QBO",
        width: "184px",
        align: "right",
        sortable: true,
        sortValue: (tx) => tx.readiness,
        cell: (tx) => (
          <button
            type="button"
            aria-label={`Open ${tx.cleanMerchant} readiness details`}
            onClick={() => onOpenTxDrawer(tx.id)}
            className="inline-flex justify-end"
          >
            {renderReadinessPill(tx)}
          </button>
        ),
      },
    ],
    [
      accountName,
      allReadySelected,
      justArrivedRowIds,
      newRowIds,
      onOpenTxDrawer,
      onToggleBulk,
      onToggleSelectAllReady,
      readyInView,
      reduceMotion,
      selectedTxId,
      someReadySelected,
    ],
  );

  const selectedIncompleteAccount =
    selectedAccountId !== "all"
      ? accounts.find((a) => a.id === selectedAccountId && a.syncStatus === "incomplete_pull")
      : undefined;
  const pullGap = selectedIncompleteAccount
    ? Math.max(
        1,
        selectedIncompleteAccount.qboForReviewCount - selectedIncompleteAccount.aqqruePulledCount,
      )
    : 0;

  return (
    <div className="flex min-h-[380px] flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xs max-md:h-[68vh]">
      {/* Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <Tabs value={filter} onValueChange={(v) => onTabChange(v as TableTab)} variant="pill">
          <TabsList>
            <TabsTrigger value="all">
              All <CountSlot value={transactions.length} loading={loading} />
            </TabsTrigger>
            <TabsTrigger value="review">
              Needs Review <CountSlot value={reviewCount} loading={loading} />
            </TabsTrigger>
            <TabsTrigger value="ready">
              Ready <CountSlot value={readyCount} loading={loading} />
            </TabsTrigger>
            <TabsTrigger value="synced">
              Synced / Faults <CountSlot value={syncedCount} loading={loading} />
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="text"
            value={query}
            onChange={onQueryChange}
            maxLength={MAX_SEARCH_LENGTH}
            placeholder="Search merchant, bank text..."
            aria-label="Search transactions"
            leftIcon={<Search className="size-3.5" />}
            classNames={{
              root: "w-56",
              field: "h-8 rounded-lg bg-card/60",
              input: "text-xs pl-8",
              leftIcon: "left-2.5",
            }}
          />

          {selectedIncompleteAccount && (
            <RefreshButton
              key={selectedIncompleteAccount.id}
              onRefresh={() => onRetryAccountPull(selectedIncompleteAccount.id)}
              labels={{
                refresh: `Sync ${pullGap} Missing (${selectedIncompleteAccount.aqqruePulledCount}/${selectedIncompleteAccount.qboForReviewCount})`,
                refreshing: `Pulling ${pullGap}...`,
                updated: `${selectedIncompleteAccount.qboForReviewCount}/${selectedIncompleteAccount.qboForReviewCount} Synced`,
              }}
              className="h-8 min-w-[176px] justify-center rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700"
            />
          )}

          <StatefulButton
            state={batchSyncState}
            size="sm"
            variant="primary"
            disabled={readySelected.length === 0 && batchSyncState === "idle"}
            loadingText="Syncing QBO"
            successText="Synced"
            icon={<ArrowRight className="size-3.5" />}
            onClick={() => onApproveBatch(readySelected.map((t) => t.id))}
            className="h-8 w-[172px] rounded-lg"
          >
            Approve {readySelected.length} Selected
          </StatefulButton>
        </div>
      </div>

      {/* Virtualized beUI Table with built-in sticky header */}
      <div
        ref={viewportRef}
        aria-busy={loading}
        className={cn("min-h-0 flex-1", loading && "shimmer")}
      >
        <Table
          data={filteredTxs}
          loading={loading}
          columns={columns}
          getRowId={(tx) => tx.id}
          rowHeight={56}
          height={tableHeight}
          overscan={10}
          resizable
          onRowClick={(tx) => onOpenTxDrawer(tx.id)}
          getRowClassName={(tx) =>
            selectedTxId === tx.id
              ? "bg-primary/[0.06] hover:bg-primary/[0.08]"
              : tx.readiness === "partial_qbo_match_pending"
                ? "bg-amber-50/50 hover:bg-amber-50 dark:bg-amber-950/20"
                : newRowIds?.has(tx.id)
                  ? "bg-emerald-500/[0.06] duration-300 ease-(--ease-out) hover:bg-emerald-500/[0.09] dark:bg-emerald-500/[0.1]"
                  : "duration-300 ease-(--ease-out)"
          }
          className="border-0 text-xs"
          emptyState={
            <span className="text-xs text-muted-foreground">
              No transactions match this filter.
            </span>
          }
        />
      </div>

      {/* Pinned Status Bar */}
      <div className="flex shrink-0 items-center justify-between border-t border-border bg-card/40 px-4 py-2 text-[11px] text-muted-foreground">
        <span className={cn(loading && "invisible")}>
          Showing {filteredTxs.length} of {transactions.length} rows · Click column headers to sort
          or drag edges to resize
        </span>
        <span className={cn("tabular-nums", loading && "invisible")}>
          {readySelected.length} ready selected for QBO
        </span>
      </div>
    </div>
  );
}

function renderReadinessPill(tx: FeedRow) {
  switch (tx.readiness) {
    case "ready":
      return (
        <span className="inline-flex items-center rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-medium text-muted-foreground hover:border-border-strong">
          Ready
        </span>
      );
    case "needs_choice":
      return (
        <AnimatedBadge status="warning" size="sm">
          Choose Match ({tx.matchCandidates.length})
        </AnimatedBadge>
      );
    case "missing_document":
      return (
        <AnimatedBadge status={tx.proposedAction === "split" ? "danger" : "neutral"} size="sm">
          {tx.proposedAction === "split" ? "Blocked: No CSV" : "Needs Info"}
        </AnimatedBadge>
      );
    case "waiting_on_client":
      return (
        <AnimatedBadge status="neutral" size="sm">
          Waiting on Client
        </AnimatedBadge>
      );
    case "client_replied":
      return (
        <AnimatedBadge status="info" size="sm">
          Client Replied
        </AnimatedBadge>
      );
    case "syncing_to_qbo":
      return (
        <AnimatedBadge status="loading" size="sm">
          Syncing QBO
        </AnimatedBadge>
      );
    case "partial_qbo_match_pending":
      return (
        <AnimatedBadge status="warning" size="sm">
          {tx.qboCheckStatus === "unconfirmed_timeout"
            ? "Check Unconfirmed"
            : "Partial: Match Pending"}
        </AnimatedBadge>
      );
    case "cleared_in_qbo": {
      const status = undoStatus(tx);
      return (
        <AnimatedBadge status="success" size="sm">
          {status ? `Cleared · ${status}` : "Cleared in QBO"}
        </AnimatedBadge>
      );
    }
    case "undoing_qbo":
      return (
        <AnimatedBadge status="loading" size="sm">
          Checking QBO
        </AnimatedBadge>
      );
  }
}
