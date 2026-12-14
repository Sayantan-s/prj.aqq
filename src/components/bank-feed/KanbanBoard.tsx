"use client";

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FilePenLine,
  FileWarning,
  GitMerge,
  Layers,
  Link2,
  MessageSquare,
  RefreshCw,
  Sparkles,
  Split,
  Undo2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatedBadge } from "@/components/motion/animated-badge";
import { Button } from "@/components/motion/button/base";
import { StatefulButton, type ButtonState } from "@/components/motion/button/stateful";
import { NumberTicker } from "@/components/motion/number-ticker";
import {
  MorphPopover,
  MorphPopoverContent,
  MorphPopoverTrigger,
} from "@/components/motion/popover-morph";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/motion/tooltip";
import type { Account } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  ConfirmAction,
  confirmApprove,
  confirmApproveBatch,
  type Confirmation,
  confirmFinishMatch,
  confirmPull,
  confirmRecheck,
} from "./ConfirmAction";
import { buildRoutineClusters } from "@/lib/bank-feed/routine-clusters";
import { formatMoney, formatSignedMoney } from "./format";
import { RelativeTime } from "./relative-time";
import type { FeedRow } from "./types";
import { HoldButton } from "./HoldButton";
import { undoStatus, UndoStatusIcon } from "./UndoPanel";

interface KanbanBoardProps {
  clientName: string;
  accounts: Account[];
  selectedAccountId: string | "all";
  transactions: FeedRow[];
  selectedTxId: string | null;
  batchSyncState: ButtonState;
  onOpenTxDrawer: (txId: string) => void;
  /** These five resolve to whether they worked. The board confirms before calling them. */
  onRetryAccountPull: (accountId: string) => Promise<boolean>;
  onApproveSingle: (txId: string) => Promise<boolean>;
  onFinishMatchingQbo: (txId: string) => Promise<boolean>;
  onRecheckQboStatus: (txId: string) => Promise<boolean>;
  onApproveBatch: (txIds: string[]) => Promise<boolean>;
  onAskClient: (txId: string) => void;
  onUndoSync: (txId: string) => void;
  onSwitchToTable: () => void;
}

export function KanbanBoard({
  clientName,
  accounts,
  selectedAccountId,
  transactions,
  selectedTxId,
  batchSyncState,
  onOpenTxDrawer,
  onRetryAccountPull,
  onApproveBatch,
  onApproveSingle,
  onFinishMatchingQbo,
  onRecheckQboStatus,
  onAskClient,
  onUndoSync,
  onSwitchToTable,
}: KanbanBoardProps) {
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [clustersExpanded, setClustersExpanded] = useState(false);

  const readyRoutineTxs = transactions.filter(
    (t) => t.readiness === "ready" && t.proposedAction === "categorize",
  );
  const routineClusters = buildRoutineClusters(transactions);
  const visibleChips = routineClusters.slice(0, 6);
  const hiddenClusterCount = Math.max(0, routineClusters.length - visibleChips.length);
  const preSelectedBatchTxs = transactions.filter(
    (t) => t.readiness === "ready" && t.selectedForBulk,
  );
  const routineTotal = readyRoutineTxs.reduce((sum, t) => sum + Math.abs(t.amount), 0);

  const incompleteAccounts = accounts.filter(
    (a) =>
      a.syncStatus === "incomplete_pull" &&
      (selectedAccountId === "all" || a.id === selectedAccountId),
  );
  const partialFaultTxs = transactions.filter((t) => t.readiness === "partial_qbo_match_pending");
  const p0Count = incompleteAccounts.length + partialFaultTxs.length;

  const readyToResumeTxs = transactions.filter(
    (t) =>
      t.readiness === "client_replied" ||
      (t.readiness === "ready" && t.proposedAction !== "categorize"),
  );
  const needsJudgmentTxs = transactions.filter(
    (t) => t.readiness === "needs_choice" || t.readiness === "missing_document",
  );
  const correctionDrafts = transactions.filter((t) => t.correction?.status === "draft");
  const waitingTxs = transactions.filter((t) => t.readiness === "waiting_on_client");
  const clearedTxs = transactions.filter(
    (t) => t.readiness === "cleared_in_qbo" || t.readiness === "undoing_qbo",
  );

  const accountLabel = (accountId: string) => {
    const acc = accounts.find((a) => a.id === accountId);
    return acc ? `${acc.name.split(" ")[0]} ${acc.mask}` : accountId;
  };

  return (
    // The bottom padding keeps the last cards clear of the floating dock.
    <div className="flex flex-col gap-4 pb-16">
      {/* Routine Fast-Lane Strip (grouped by merchant rule) */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card/80 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-primary">
              <Sparkles className="size-4" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-foreground">
                  Routine Fast-Lane ·{" "}
                  <NumberTicker
                    value={readyRoutineTxs.length}
                    duration={0.5}
                    className="tabular-nums"
                  />{" "}
                  ready rows (${formatMoney(routineTotal)})
                </span>
                <span className="rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  Kept off Kanban
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground max-sm:min-h-[3lh]">
                {clientName} routine charges across {routineClusters.length}{" "}
                {routineClusters.length === 1 ? "merchant rule" : "merchant rules"} (94%+ AI
                confidence). Spot-check 1 per rule or approve in bulk.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {routineClusters.length > 0 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setClustersExpanded((v) => !v)}
                className="rounded-lg"
              >
                <Layers className="size-3.5 text-primary" />
                {clustersExpanded ? "Compact Rules" : `All Rules (${routineClusters.length})`}
                <ChevronDown
                  className={cn(
                    "size-3.5 transition-transform duration-150 ease-(--ease-out)",
                    clustersExpanded && "rotate-180",
                  )}
                />
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={onSwitchToTable} className="rounded-lg">
              View Table
            </Button>
            <StatefulButton
              state={batchSyncState}
              size="sm"
              variant="primary"
              disabled={preSelectedBatchTxs.length === 0 && batchSyncState === "idle"}
              loadingText="Syncing to QBO"
              successText="Synced"
              icon={<ArrowRight className="size-3.5" />}
              aria-haspopup="dialog"
              onClick={() => {
                if (preSelectedBatchTxs.length === 0) return;
                setConfirmation(
                  confirmApproveBatch(preSelectedBatchTxs, () =>
                    onApproveBatch(preSelectedBatchTxs.map((t) => t.id)),
                  ),
                );
              }}
              className="w-[168px] rounded-lg"
            >
              Approve {preSelectedBatchTxs.length} &amp; Sync
            </StatefulButton>
          </div>
        </div>

        {routineClusters.length > 0 &&
          (clustersExpanded ? (
            <div className="grid grid-cols-1 gap-2 border-t border-border/70 pt-3 sm:grid-cols-2 lg:grid-cols-3">
              {routineClusters.map((cluster) => {
                const hasVariance = cluster.outlierIds.size > 0;
                const amountLabel =
                  cluster.minAmount !== cluster.maxAmount
                    ? `$${formatMoney(cluster.minAmount)}–$${formatMoney(cluster.maxAmount)}`
                    : `$${formatMoney(cluster.minAmount)}`;
                return (
                  <div
                    key={cluster.key}
                    className="flex flex-col justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-semibold text-foreground">
                            {cluster.merchant}
                          </span>
                          <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-foreground tabular-nums">
                            ×{cluster.rows.length}
                          </span>
                          {hasVariance && (
                            <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                              {cluster.outlierIds.size} outlier
                            </span>
                          )}
                          {cluster.editedCount > 0 && (
                            <span className="rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                              {cluster.editedCount} edited
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                          {cluster.category} · {amountLabel} each ·{" "}
                          <span className="font-medium text-foreground tabular-nums">
                            ${formatMoney(cluster.totalAmount)}
                          </span>{" "}
                          total
                        </p>
                      </div>
                      <span className="shrink-0 text-[10px] font-medium text-muted-foreground tabular-nums">
                        {cluster.lowestConfidence}%+
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onOpenTxDrawer(cluster.rows[0].id)}
                        className="h-7 rounded-md px-2.5 text-[11px]"
                      >
                        Spot-check 1 of {cluster.rows.length} →
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-haspopup="dialog"
                        onClick={() =>
                          setConfirmation(
                            confirmApproveBatch(cluster.rows, () =>
                              onApproveBatch(cluster.rows.map((r) => r.id)),
                            ),
                          )
                        }
                        className="h-7 rounded-md px-2.5 text-[11px] font-semibold"
                      >
                        Approve {cluster.rows.length}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-2.5">
              {visibleChips.map((cluster) => (
                <button
                  key={cluster.key}
                  type="button"
                  onClick={() => onOpenTxDrawer(cluster.rows[0].id)}
                  className="inline-flex press items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 text-left text-[11px] transition-[transform,border-color,background-color] duration-150 ease-(--ease-out) hover:border-border-strong hover:bg-card"
                >
                  <span className="font-semibold text-foreground">{cluster.merchant}</span>
                  <span className="rounded bg-muted px-1 py-0.5 text-[10px] font-semibold text-foreground tabular-nums">
                    ×{cluster.rows.length}
                  </span>
                  <span className="text-muted-foreground tabular-nums">
                    · ${formatMoney(cluster.totalAmount)}
                  </span>
                  {cluster.outlierIds.size > 0 && (
                    <span
                      title={`${cluster.outlierIds.size} amount outlier(s)`}
                      className="size-1.5 rounded-full bg-amber-500"
                    />
                  )}
                </button>
              ))}
              {hiddenClusterCount > 0 && (
                <button
                  type="button"
                  onClick={() => setClustersExpanded(true)}
                  className="inline-flex press items-center rounded-lg border border-dashed border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground"
                >
                  +{hiddenClusterCount} more rules
                </button>
              )}
            </div>
          ))}
      </div>

      {/* 4-Column Exception Triage Kanban */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
        {/* Column 1: P0 Sync & QBO Faults */}
        <KanbanColumn
          title="P0 · Sync & QBO Faults"
          count={p0Count}
          tone="amber"
          emptyText="All accounts pulled completely and zero partial QBO matches pending."
        >
          {incompleteAccounts.map((acc) => (
            <article
              key={acc.id}
              className="flex flex-col gap-2.5 rounded-xl border border-amber-400/70 bg-background p-3.5 shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2">
                <AnimatedBadge status="warning" size="sm">
                  Pull Gap · {acc.aqqruePulledCount}/{acc.qboForReviewCount}
                </AnimatedBadge>
                <span className="font-mono text-[10px] text-muted-foreground">{acc.mask}</span>
              </div>
              <div>
                <p className="text-xs font-semibold text-foreground">{acc.name}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  QBO shows {acc.qboForReviewCount} in For Review; Aqqrue pulled{" "}
                  {acc.aqqruePulledCount}. Retry pulls only the missing rows and keeps edits.
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <Button
                  size="sm"
                  aria-haspopup="dialog"
                  onClick={() =>
                    setConfirmation(confirmPull(acc, () => onRetryAccountPull(acc.id)))
                  }
                  className="h-7 min-w-[146px] rounded-lg bg-amber-600 px-2.5 text-[11px] font-semibold text-white hover:bg-amber-700"
                >
                  <RefreshCw className="size-3" />
                  Retry (Keep Edits)
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onSwitchToTable}
                  className="h-7 rounded-lg px-2.5 text-[11px]"
                >
                  Feed →
                </Button>
              </div>
            </article>
          ))}

          {partialFaultTxs.map((tx) => {
            const isTimeout = tx.qboCheckStatus === "unconfirmed_timeout";
            return (
              <article
                key={tx.id}
                className={cn(
                  "flex flex-col gap-2.5 rounded-xl border border-amber-400/80 bg-background p-3.5 transition-[border-color,background-color] duration-150 ease-(--ease-out) hover:border-amber-500",
                  selectedTxId === tx.id &&
                    "border-amber-500 bg-gradient-to-br from-amber-500/[0.12] via-amber-400/[0.04] to-background dark:from-amber-500/[0.2]",
                )}
              >
                <button
                  type="button"
                  aria-label={`Inspect ${tx.cleanMerchant}`}
                  onClick={() => onOpenTxDrawer(tx.id)}
                  className="flex w-full flex-col gap-2 text-left"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <AnimatedBadge status="warning" size="sm">
                      {isTimeout
                        ? `Check Timeout · ${tx.qboEntryId}`
                        : `Match Failed · ${tx.qboEntryId}`}
                    </AnimatedBadge>
                    <span className="text-xs font-semibold text-foreground tabular-nums">
                      {formatSignedMoney(tx.amount)}
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      {tx.cleanMerchant} · {accountLabel(tx.accountId)}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                      {isTimeout
                        ? "Approved & sent to QBO, but clearance check timed out. Re-check QBO before re-posting."
                        : "Entry created in QuickBooks ledger, but bank-feed row failed to match. Do not re-create entry."}
                    </p>
                  </div>
                </button>
                <div className="flex items-center justify-between gap-2 pt-1">
                  {isTimeout ? (
                    <Button
                      size="sm"
                      aria-haspopup="dialog"
                      onClick={() =>
                        setConfirmation(
                          confirmRecheck(tx, accountLabel(tx.accountId), () =>
                            onRecheckQboStatus(tx.id),
                          ),
                        )
                      }
                      className="h-7 rounded-lg bg-amber-700 px-2.5 text-[11px] text-white hover:bg-amber-800"
                    >
                      <RefreshCw className="size-3" />
                      Re-check QBO
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      aria-haspopup="dialog"
                      onClick={() =>
                        setConfirmation(
                          confirmFinishMatch(tx, accountLabel(tx.accountId), () =>
                            onFinishMatchingQbo(tx.id),
                          ),
                        )
                      }
                      className="h-7 rounded-lg bg-amber-700 px-2.5 text-[11px] text-white hover:bg-amber-800"
                    >
                      <Link2 className="size-3" />
                      Finish Matching
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenTxDrawer(tx.id)}
                    className="h-7 rounded-lg px-2.5 text-[11px]"
                  >
                    Inspect
                  </Button>
                </div>
              </article>
            );
          })}
        </KanbanColumn>

        {/* Column 2: P1 Ready to Resume */}
        <KanbanColumn
          title="P1 · Ready to Resume"
          count={readyToResumeTxs.length}
          tone="blue"
          emptyText="Unblocked client replies & uploaded split reports land here."
        >
          {readyToResumeTxs.map((tx) => {
            const latestReply = [...tx.clientMessages].reverse().find((m) => m.sender === "client");
            const isSyncing = tx.readiness === "syncing_to_qbo";

            return (
              <article
                key={tx.id}
                className={cn(
                  "flex flex-col gap-2.5 rounded-xl border border-sky-300 bg-background p-3.5 transition-[border-color,background-color] duration-150 ease-(--ease-out) hover:border-sky-500",
                  selectedTxId === tx.id &&
                    "border-sky-500 bg-gradient-to-br from-sky-500/[0.12] via-sky-400/[0.04] to-background dark:from-sky-500/[0.2]",
                )}
              >
                <button
                  type="button"
                  onClick={() => onOpenTxDrawer(tx.id)}
                  className="flex w-full flex-col gap-2 text-left"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <AnimatedBadge status={latestReply ? "info" : "success"} size="sm">
                      {latestReply ? "Client Replied" : tx.reportAttached ? "Split Ready" : "Ready"}
                    </AnimatedBadge>
                    <span className="text-xs font-semibold text-foreground tabular-nums">
                      {formatSignedMoney(tx.amount)}
                    </span>
                  </div>

                  <div className="w-full">
                    <p className="text-xs font-semibold text-foreground">
                      {tx.cleanMerchant} · {accountLabel(tx.accountId)}
                    </p>
                    {latestReply ? (
                      <p className="mt-1 rounded-md bg-sky-50 px-2 py-1 text-[11px] font-medium text-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
                        &ldquo;{latestReply.text}&rdquo;
                      </p>
                    ) : (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {tx.proposedAction === "split"
                          ? isSplitBalanced(tx)
                            ? `${tx.splitLines.length} balanced lines ($${formatMoney(tx.amount)}) ready`
                            : `Split lines don't add up to $${formatMoney(tx.amount)} yet`
                          : tx.proposedAction === "match"
                            ? `Matched to ${tx.matchCandidates.find((c) => c.id === tx.selectedMatchId)?.qboRef}`
                            : `Proposed: ${tx.proposedCategory}`}
                      </p>
                    )}
                  </div>
                </button>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <Button
                    size="sm"
                    disabled={isSyncing || (tx.proposedAction === "split" && !isSplitBalanced(tx))}
                    aria-haspopup="dialog"
                    onClick={() =>
                      setConfirmation(
                        confirmApprove(tx, accountLabel(tx.accountId), () =>
                          onApproveSingle(tx.id),
                        ),
                      )
                    }
                    className="h-7 rounded-lg px-2.5 text-[11px]"
                  >
                    <CheckCircle2 className="size-3" />
                    Approve &amp; Clear
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenTxDrawer(tx.id)}
                    className="h-7 rounded-lg px-2.5 text-[11px]"
                  >
                    Open Drawer
                  </Button>
                </div>
              </article>
            );
          })}
        </KanbanColumn>

        {/* Column 3: P1/P2 Needs Accountant Judgment */}
        <KanbanColumn
          title="P1/P2 · Needs Judgment"
          count={needsJudgmentTxs.length + correctionDrafts.length}
          tone="neutral"
          emptyText="No ambiguous matches or missing documents remaining."
        >
          {correctionDrafts.map((tx) => (
            <article
              key={`correction-${tx.id}`}
              className="rounded-xl border border-border bg-background p-3.5 transition-colors duration-150 ease-(--ease-out) hover:border-border-strong"
            >
              <button
                type="button"
                onClick={() => onOpenTxDrawer(tx.id)}
                className="flex w-full flex-col gap-2.5 text-left"
              >
                <span className="flex w-full items-center justify-between gap-2">
                  <AnimatedBadge
                    status="neutral"
                    size="sm"
                    icon={<FilePenLine className="size-3" />}
                  >
                    Approve Correction
                  </AnimatedBadge>
                  <span className="text-xs font-semibold text-foreground tabular-nums">
                    {formatSignedMoney(tx.amount)}
                  </span>
                </span>
                <span>
                  <span className="block text-xs font-semibold text-foreground">
                    {tx.cleanMerchant} · {accountLabel(tx.accountId)}
                  </span>
                  <span className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                    Moves ${formatMoney(tx.amount)} from {tx.correction?.fromCategory} to{" "}
                    {tx.correction?.toCategory}, dated in an open period.
                  </span>
                </span>
                <span className="text-[11px] font-medium text-primary">Review Draft →</span>
              </button>
            </article>
          ))}
          {needsJudgmentTxs.map((tx) => {
            const isMatch = tx.proposedAction === "match";
            const isSplit = tx.proposedAction === "split";
            return (
              <article
                key={tx.id}
                className={cn(
                  "flex flex-col gap-2.5 rounded-xl border bg-background p-3.5 transition-[border-color,background-color] duration-150 ease-(--ease-out) hover:border-border-strong",
                  isSplit && !tx.reportAttached
                    ? "border-rose-300 dark:border-rose-900"
                    : "border-border",
                  selectedTxId === tx.id &&
                    "border-primary/70 bg-gradient-to-br from-primary/[0.11] via-emerald-500/[0.04] to-background",
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenTxDrawer(tx.id)}
                      className="text-left"
                    >
                      <AnimatedBadge
                        status={isSplit ? "danger" : isMatch ? "warning" : "neutral"}
                        size="sm"
                        icon={
                          isSplit ? (
                            <Split className="size-3" />
                          ) : isMatch ? (
                            <GitMerge className="size-3" />
                          ) : (
                            <FileWarning className="size-3" />
                          )
                        }
                      >
                        {isSplit
                          ? "Blocked: No CSV"
                          : isMatch
                            ? `Choose Match (${tx.matchCandidates.length})`
                            : "Needs Info"}
                      </AnimatedBadge>
                    </button>
                    <Tooltip>
                      <TooltipTrigger>
                        <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                          {tx.aiConfidence}% conf
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>
                        AI Confidence ({tx.aiConfidence}%) is separate from Readiness to post.
                      </TooltipContent>
                    </Tooltip>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenTxDrawer(tx.id)}
                    className="text-xs font-semibold text-foreground tabular-nums"
                  >
                    {formatSignedMoney(tx.amount)}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenTxDrawer(tx.id)}
                  className="flex w-full flex-col gap-2 text-left"
                >
                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      {tx.cleanMerchant} · {accountLabel(tx.accountId)}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                      {tx.aiExplanation}
                    </p>
                  </div>

                  <span className="text-[11px] font-medium text-primary">
                    {isSplit
                      ? "Upload Payroll Report →"
                      : isMatch
                        ? "Pick QBO Match →"
                        : "Choose a Category →"}
                  </span>
                </button>
                {!isSplit && !isMatch && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onAskClient(tx.id)}
                    className="h-7 self-start rounded-lg px-2.5 text-[11px]"
                  >
                    <MessageSquare className="size-3" />
                    Ask Client
                  </Button>
                )}
              </article>
            );
          })}
        </KanbanColumn>

        {/* Column 4: Waiting on Client (Non-blocking) */}
        <KanbanColumn
          title="Waiting on Client"
          count={waitingTxs.length}
          tone="muted"
          emptyText="Ask a client about a vague charge to park it here without blocking other work."
        >
          {waitingTxs.map((tx) => {
            const lastQ = [...tx.clientMessages].reverse().find((m) => m.sender === "accountant");
            return (
              <article
                key={tx.id}
                className={cn(
                  "flex flex-col gap-2.5 rounded-xl border border-border bg-background p-3.5 transition-[border-color,background-color] duration-150 ease-(--ease-out) hover:border-border-strong",
                  selectedTxId === tx.id &&
                    "border-primary/70 bg-gradient-to-br from-primary/[0.11] via-emerald-500/[0.04] to-background",
                )}
              >
                <button
                  type="button"
                  onClick={() => onOpenTxDrawer(tx.id)}
                  className="flex w-full flex-col gap-2 text-left"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <AnimatedBadge status="neutral" size="sm" icon={<Clock className="size-3" />}>
                      {tx.askedAt ? (
                        <>
                          Asked <RelativeTime value={tx.askedAt} />
                        </>
                      ) : (
                        "Waiting"
                      )}
                    </AnimatedBadge>
                    <span className="text-xs font-semibold text-foreground tabular-nums">
                      {formatSignedMoney(tx.amount)}
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      {tx.cleanMerchant} · {accountLabel(tx.accountId)}
                    </p>
                    {lastQ && (
                      <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground italic">
                        &ldquo;{lastQ.text}&rdquo;
                      </p>
                    )}
                  </div>
                </button>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onAskClient(tx.id)}
                    className="h-7 rounded-lg px-2.5 text-[11px]"
                  >
                    <MessageSquare className="size-3" />
                    Open Chat
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onOpenTxDrawer(tx.id)}
                    className="h-7 rounded-lg px-2 text-[11px]"
                  >
                    Details
                  </Button>
                </div>
              </article>
            );
          })}
        </KanbanColumn>
      </div>

      {/* Floating Recently Synced & Hold-to-Undo Dock (Option A) */}
      {clearedTxs.length > 0 && (
        <ClearedQboDock
          clearedTxs={clearedTxs}
          onOpenTxDrawer={onOpenTxDrawer}
          onUndoSync={onUndoSync}
        />
      )}

      <ConfirmAction confirmation={confirmation} onClose={() => setConfirmation(null)} />
    </div>
  );
}

function ClearedQboDock({
  clearedTxs,
  onOpenTxDrawer,
  onUndoSync,
}: {
  clearedTxs: FeedRow[];
  onOpenTxDrawer: (txId: string) => void;
  onUndoSync: (txId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const latest = clearedTxs[0];

  return (
    <MorphPopover
      open={open}
      onOpenChange={setOpen}
      className="fixed bottom-4 left-4 z-30 sm:left-[50%] sm:translate-x-[-50%]"
    >
      <MorphPopoverTrigger>
        <button
          type="button"
          className="group grid w-[calc(100vw-6rem)] grid-cols-[auto_1fr_auto] items-center gap-3 rounded-2xl border border-border bg-background py-3 pr-3 pl-4 text-left text-xs shadow-[0_10px_28px_-8px_rgb(0_0_0/0.18)] transition-colors duration-150 sm:w-[30rem] md:w-[32.5rem] [@media(hover:hover)_and_(pointer:fine)]:hover:border-border-strong"
        >
          <span className="inline-flex items-center gap-2 font-semibold text-foreground tabular-nums">
            <CheckCircle2 className="size-4 text-primary" />
            <span>
              <NumberTicker value={clearedTxs.length} duration={0.45} /> Cleared in QBO
            </span>
          </span>
          <span className="truncate text-[11px] text-muted-foreground">
            {latest && (
              <span className="hidden border-l border-border pl-3 sm:inline">
                Last: {latest.cleanMerchant} {formatSignedMoney(latest.amount)}
              </span>
            )}
          </span>
          {/* Pressing shrinks only this: the panel is placed by measuring the whole bar. */}
          <span className="inline-flex h-7 items-center gap-1 rounded-lg bg-muted px-2.5 text-[11px] font-medium text-foreground transition-transform duration-120 ease-(--ease-out) group-active:scale-[0.97]">
            {/* Both labels take up the space, so the button is one width open or closed. */}
            <span className="grid text-center *:[grid-area:1/1]">
              <span className={cn(open && "invisible")}>Review &amp; Undo</span>
              <span className={cn(!open && "invisible")}>Hide</span>
            </span>
            <ChevronUp
              className={cn(
                "size-3 transition-transform duration-200 ease-(--ease-out)",
                open && "rotate-180",
              )}
            />
          </span>
        </button>
      </MorphPopoverTrigger>

      <MorphPopoverContent
        side="top"
        align="start"
        sideOffset={8}
        radius={16}
        className="w-[calc(100vw-2rem)] overflow-hidden p-0 sm:w-[30rem] md:w-[32.5rem]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border bg-card/70 px-4 py-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-4 text-primary" />
            <div>
              <h3 className="text-xs font-semibold text-foreground">
                Verified in QuickBooks &ldquo;Categorized&rdquo; ({clearedTxs.length})
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Undo checks QuickBooks first, and stops if the entry is locked or was edited.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close cleared items tray"
            onClick={() => setOpen(false)}
            className="flex size-7 press items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        </div>

        <div className="max-h-[280px] divide-y divide-border/70 overflow-y-auto overscroll-contain">
          {clearedTxs.map((tx) => {
            const isUndoing = tx.readiness === "undoing_qbo";
            const status = undoStatus(tx);
            return (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors duration-150 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-card/60"
              >
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenTxDrawer(tx.id);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-foreground">
                      {tx.cleanMerchant}
                    </span>
                    <span className="font-mono text-[10px] text-primary">{tx.qboEntryId}</span>
                  </div>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {formatSignedMoney(tx.amount)} · {tx.qboSyncNote}
                  </p>
                </button>

                {/* One width for every state, so the row text never moves. */}
                <div className="flex w-[136px] shrink-0 justify-center">
                  {isUndoing ? (
                    <AnimatedBadge status="loading" size="sm">
                      Checking QBO
                    </AnimatedBadge>
                  ) : status ? (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onOpenTxDrawer(tx.id);
                      }}
                      className="inline-flex h-7 w-full press items-center justify-center gap-1 rounded-lg border border-border bg-background text-[11px] font-medium text-foreground hover:bg-card"
                    >
                      <UndoStatusIcon tx={tx} />
                      {status}
                    </button>
                  ) : (
                    <HoldButton onHold={() => onUndoSync(tx.id)} className="h-7 w-full text-[11px]">
                      <Undo2 className="size-3" />
                      Hold to Undo
                    </HoldButton>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </MorphPopoverContent>
    </MorphPopover>
  );
}

/** Pass `loading` with skeleton cards as children while the rows are on their way. */
export function KanbanColumn({
  title,
  count = 0,
  tone,
  emptyText,
  loading = false,
  children,
}: {
  title: string;
  count?: number;
  tone: "amber" | "blue" | "neutral" | "muted";
  emptyText?: string;
  loading?: boolean;
  children: React.ReactNode;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollTop, setCanScrollTop] = useState(false);
  const [canScrollBottom, setCanScrollBottom] = useState(false);

  const updateScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollTop(el.scrollTop > 4);
    setCanScrollBottom(el.scrollHeight - el.clientHeight - el.scrollTop > 4);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const frame = requestAnimationFrame(updateScroll);
    if (typeof ResizeObserver === "undefined") {
      return () => cancelAnimationFrame(frame);
    }
    const ro = new ResizeObserver(updateScroll);
    ro.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [count, updateScroll]);

  const toneClass = {
    amber: "border-amber-300/70 bg-amber-50/40 dark:bg-amber-950/10",
    blue: "border-sky-300/70 bg-sky-50/40 dark:bg-sky-950/10",
    neutral: "border-border bg-card/70",
    muted: "border-border bg-card/40",
  }[tone];

  const fadeBg = {
    amber: "from-amber-50/95 dark:from-amber-950/80",
    blue: "from-sky-50/95 dark:from-sky-950/80",
    neutral: "from-card/95",
    muted: "from-card/95",
  }[tone];

  const badgeTone = {
    amber: "bg-amber-600 text-white",
    blue: "bg-sky-600 text-white",
    neutral: "bg-foreground text-background",
    muted: "bg-muted-foreground/80 text-white",
  }[tone];

  const list = Array.isArray(children)
    ? children.flat().filter(Boolean)
    : children
      ? [children]
      : [];

  return (
    <div
      className={cn(
        "flex h-[460px] flex-col gap-2.5 rounded-2xl border p-3 lg:h-[calc(100vh-390px)] lg:max-h-[540px] lg:min-h-[380px]",
        toneClass,
      )}
    >
      <div className="flex shrink-0 items-center justify-between px-1 py-0.5">
        <div className="flex items-center gap-1.5">
          {tone === "amber" && <AlertTriangle className="size-3.5 text-amber-700" />}
          <h2 className="text-xs font-semibold tracking-tight text-foreground">{title}</h2>
        </div>
        <span
          className={cn(
            "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
            loading ? "bg-foreground/[0.07] text-transparent" : badgeTone,
          )}
        >
          {count}
        </span>
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollRef}
          onScroll={updateScroll}
          className="flex h-full [scrollbar-width:thin] flex-col gap-2.5 overflow-y-auto overscroll-contain pr-0.5 [-ms-overflow-style:none]"
        >
          {list.length === 0 ? (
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
            "pointer-events-none absolute top-0 right-0 left-0 h-5 bg-gradient-to-b to-transparent transition-opacity duration-150 ease-(--ease-out)",
            fadeBg,
            canScrollTop ? "opacity-100" : "opacity-0",
          )}
        />
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute right-0 bottom-0 left-0 h-6 bg-gradient-to-t to-transparent transition-opacity duration-150 ease-(--ease-out)",
            fadeBg,
            canScrollBottom ? "opacity-100" : "opacity-0",
          )}
        />
      </div>
    </div>
  );
}

function isSplitBalanced({ splitLines, amount }: FeedRow) {
  const total = splitLines.reduce((sum, line) => sum + line.amount, 0);
  return splitLines.length > 0 && Math.abs(total - Math.abs(amount)) < 0.01;
}
