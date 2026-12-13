"use client";

import { ArrowRight, Pencil, Search } from "lucide-react";
import { useState } from "react";
import { AnimatedBadge } from "@/components/motion/animated-badge";
import { StatefulButton, type ButtonState } from "@/components/motion/button/stateful";
import { Tabs, TabsList, TabsTrigger } from "@/components/motion/tabs";
import type { BankAccount, BankTransaction } from "@/lib/types";
import { cn } from "@/lib/utils";
import { formatSignedMoney } from "./format";

interface FeedTableProps {
  accounts: BankAccount[];
  transactions: BankTransaction[];
  selectedTxId: string | null;
  batchSyncState: ButtonState;
  onOpenTxDrawer: (txId: string) => void;
  onToggleBulk: (txId: string) => void;
  onToggleSelectAllReady: (checked: boolean) => void;
  onApproveBatch: (txIds: string[]) => void;
}

type TableFilter = "all" | "review" | "ready" | "synced";

export function FeedTable({
  accounts,
  transactions,
  selectedTxId,
  batchSyncState,
  onOpenTxDrawer,
  onToggleBulk,
  onToggleSelectAllReady,
  onApproveBatch,
}: FeedTableProps) {
  const [filter, setFilter] = useState<TableFilter>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [showAll, setShowAll] = useState(false);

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

  const filteredTxs = transactions.filter((t) => {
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

  const PAGE_SIZE = 50;
  const totalPages = Math.max(1, Math.ceil(filteredTxs.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const visibleTxs = showAll
    ? filteredTxs
    : filteredTxs.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const readySelected = transactions.filter((t) => t.readiness === "ready" && t.selectedForBulk);
  const readyInView = visibleTxs.filter((t) => t.readiness === "ready");
  const allReadySelected = readyInView.length > 0 && readyInView.every((t) => t.selectedForBulk);

  const accountName = (id: string) => {
    const a = accounts.find((acc) => acc.id === id);
    return a ? `${a.name.split(" ")[0]} ${a.mask}` : id;
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-background shadow-2xs">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as TableFilter)} variant="pill">
          <TabsList>
            <TabsTrigger value="all">All ({transactions.length})</TabsTrigger>
            <TabsTrigger value="review">Needs Review ({reviewCount})</TabsTrigger>
            <TabsTrigger value="ready">Ready ({readyCount})</TabsTrigger>
            <TabsTrigger value="synced">Synced / Faults ({syncedCount})</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search merchant, bank text..."
              aria-label="Search transactions"
              className="h-8 w-52 rounded-lg border border-border bg-card/60 pr-3 pl-8 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
          </div>

          <StatefulButton
            state={batchSyncState}
            size="sm"
            variant="primary"
            disabled={readySelected.length === 0 && batchSyncState === "idle"}
            loadingText="Syncing QBO"
            successText="Synced"
            icon={<ArrowRight className="size-3.5" />}
            onClick={() => onApproveBatch(readySelected.map((t) => t.id))}
            className="h-8 rounded-lg"
          >
            Approve {readySelected.length} Selected
          </StatefulButton>
        </div>
      </div>

      {/* Quiet Ledger Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-card/60 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              <th className="w-10 px-4 py-2.5">
                <input
                  type="checkbox"
                  checked={allReadySelected}
                  disabled={readyInView.length === 0}
                  onChange={(e) => onToggleSelectAllReady(e.target.checked)}
                  aria-label="Select all ready rows"
                  className="size-3.5 rounded border-border accent-primary"
                />
              </th>
              <th className="px-3 py-2.5">Date</th>
              <th className="px-3 py-2.5">Merchant / Bank Feed</th>
              <th className="px-3 py-2.5">Account</th>
              <th className="px-3 py-2.5 text-right">Amount</th>
              <th className="px-3 py-2.5">Proposal &amp; Confidence</th>
              <th className="px-4 py-2.5 text-right">Readiness / QBO</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {visibleTxs.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-xs text-muted-foreground">
                  No transactions match this filter.
                </td>
              </tr>
            ) : (
              visibleTxs.map((tx) => {
                const canCheck = tx.readiness === "ready";
                const isSelected = selectedTxId === tx.id;
                const isPartial = tx.readiness === "partial_qbo_match_pending";

                return (
                  <tr
                    key={tx.id}
                    className={cn(
                      "transition-colors duration-150",
                      isSelected
                        ? "bg-primary/[0.06]"
                        : isPartial
                          ? "bg-amber-50/60 hover:bg-amber-50 dark:bg-amber-950/20"
                          : "hover:bg-card/80",
                    )}
                  >
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={tx.selectedForBulk && canCheck}
                        disabled={!canCheck}
                        onChange={() => onToggleBulk(tx.id)}
                        aria-label={`Select ${tx.cleanMerchant}`}
                        className="size-3.5 rounded border-border accent-primary disabled:opacity-35"
                      />
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px] whitespace-nowrap text-muted-foreground">
                      {tx.date}
                    </td>
                    <td className="max-w-xs px-3 py-3">
                      <button
                        type="button"
                        aria-label={`Inspect ${tx.cleanMerchant}`}
                        onClick={() => onOpenTxDrawer(tx.id)}
                        className="w-full text-left"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-semibold text-foreground hover:text-primary hover:underline">
                            {tx.cleanMerchant}
                          </span>
                          {tx.userEdited && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                              <Pencil className="size-2.5" />
                              Edited
                            </span>
                          )}
                        </div>
                        <p className="truncate font-mono text-[10px] text-muted-foreground">
                          {tx.bankDescription}
                        </p>
                      </button>
                    </td>
                    <td className="px-3 py-3 text-[11px] whitespace-nowrap text-muted-foreground">
                      {accountName(tx.accountId)}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold whitespace-nowrap text-foreground tabular-nums">
                      {formatSignedMoney(tx.amount)}
                    </td>
                    <td className="px-3 py-3">
                      <span className="text-foreground">
                        {tx.proposedAction === "match"
                          ? "Match QBO Payment"
                          : tx.proposedAction === "split"
                            ? `Split (${tx.splitLines?.length ?? 0} lines)`
                            : tx.proposedCategory}
                      </span>{" "}
                      <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground tabular-nums">
                        {tx.aiConfidence}%
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        aria-label={`Open ${tx.cleanMerchant} readiness details`}
                        onClick={() => onOpenTxDrawer(tx.id)}
                      >
                        {renderReadinessPill(tx)}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {filteredTxs.length > PAGE_SIZE && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2.5 text-[11px] text-muted-foreground">
          <span>
            Showing{" "}
            {showAll
              ? `1–${filteredTxs.length}`
              : `${safePage * PAGE_SIZE + 1}–${Math.min(
                  (safePage + 1) * PAGE_SIZE,
                  filteredTxs.length,
                )}`}{" "}
            of {filteredTxs.length} rows
          </span>
          <div className="flex items-center gap-1.5">
            {!showAll && totalPages > 1 && (
              <>
                <button
                  type="button"
                  disabled={safePage === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="rounded-md border border-border bg-card px-2 py-1 font-medium text-foreground hover:bg-muted disabled:opacity-40"
                >
                  Prev
                </button>
                <span className="px-1 font-mono tabular-nums">
                  {safePage + 1}/{totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  className="rounded-md border border-border bg-card px-2 py-1 font-medium text-foreground hover:bg-muted disabled:opacity-40"
                >
                  Next
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="rounded-md border border-border bg-card px-2.5 py-1 font-medium text-primary hover:bg-muted"
            >
              {showAll ? "Paginate (50)" : `Show all ${filteredTxs.length}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function renderReadinessPill(tx: BankTransaction) {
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
          Choose Match ({tx.matchCandidates?.length ?? 2})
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
    case "cleared_in_qbo":
      return (
        <AnimatedBadge status="success" size="sm">
          Cleared in QBO
        </AnimatedBadge>
      );
    case "undoing_qbo":
      return (
        <AnimatedBadge status="loading" size="sm">
          Undoing QBO
        </AnimatedBadge>
      );
  }
}
