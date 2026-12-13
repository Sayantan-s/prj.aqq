"use client";

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileWarning,
  GitMerge,
  Link2,
  MessageSquare,
  RefreshCw,
  Sparkles,
  Split,
  Undo2,
} from "lucide-react";
import { AnimatedBadge } from "@/components/motion/animated-badge";
import { Button } from "@/components/motion/button/base";
import { StatefulButton, type ButtonState } from "@/components/motion/button/stateful";
import { HoldActionButton } from "@/components/motion/hold-action-button";
import { NumberTicker } from "@/components/motion/number-ticker";
import { RefreshButton } from "@/components/motion/refresh-button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/motion/tooltip";
import type { BankAccount, BankTransaction } from "@/lib/types";
import { cn } from "@/lib/utils";
import { formatMoney, formatSignedMoney } from "./format";

interface KanbanBoardProps {
  clientName: string;
  accounts: BankAccount[];
  transactions: BankTransaction[];
  selectedTxId: string | null;
  batchSyncState: ButtonState;
  onOpenTxDrawer: (txId: string) => void;
  onRetryAccountPull: (accountId: string) => Promise<void>;
  onApproveBatch: (txIds: string[]) => void;
  onApproveSingle: (txId: string) => void;
  onFinishMatchingQbo: (txId: string) => void;
  onRecheckQboStatus: (txId: string) => void;
  onSimulateReply: (txId: string) => void;
  onUndoSync: (txId: string) => void;
  onSwitchToTable: () => void;
}

export function KanbanBoard({
  clientName,
  accounts,
  transactions,
  selectedTxId,
  batchSyncState,
  onOpenTxDrawer,
  onRetryAccountPull,
  onApproveBatch,
  onApproveSingle,
  onFinishMatchingQbo,
  onRecheckQboStatus,
  onSimulateReply,
  onUndoSync,
  onSwitchToTable,
}: KanbanBoardProps) {
  const readyRoutineTxs = transactions.filter(
    (t) => t.readiness === "ready" && t.proposedAction === "categorize",
  );
  const preSelectedBatchTxs = transactions.filter(
    (t) => t.readiness === "ready" && t.selectedForBulk,
  );
  const routineTotal = readyRoutineTxs.reduce((sum, t) => sum + Math.abs(t.amount), 0);
  const sampleTx =
    readyRoutineTxs.find((t) => t.id === "tx-figma-120") ?? readyRoutineTxs[0] ?? null;

  const incompleteAccounts = accounts.filter((a) => a.syncStatus === "incomplete_pull");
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
  const waitingTxs = transactions.filter((t) => t.readiness === "waiting_on_client");
  const clearedTxs = transactions.filter(
    (t) => t.readiness === "cleared_in_qbo" || t.readiness === "undoing_qbo",
  );

  const accountLabel = (accountId: string) => {
    const acc = accounts.find((a) => a.id === accountId);
    return acc ? `${acc.name.split(" ")[0]} ${acc.mask}` : accountId;
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Routine Fast-Lane Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/80 px-4 py-3">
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
            <p className="text-[11px] text-muted-foreground">
              {clientName} routine charges (94%+ AI confidence). Spot-check or bulk-approve{" "}
              {preSelectedBatchTxs.length} selected rows to QuickBooks.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sampleTx && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onOpenTxDrawer(sampleTx.id)}
              className="rounded-lg"
            >
              Spot-check ({sampleTx.cleanMerchant} ${formatMoney(sampleTx.amount)})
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
            onClick={() =>
              onApproveBatch(
                preSelectedBatchTxs.length > 0
                  ? preSelectedBatchTxs.map((t) => t.id)
                  : readyRoutineTxs.map((t) => t.id),
              )
            }
            className="rounded-lg"
          >
            Approve{" "}
            {preSelectedBatchTxs.length > 0 ? preSelectedBatchTxs.length : readyRoutineTxs.length}{" "}
            &amp; Sync
          </StatefulButton>
        </div>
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
                <RefreshButton
                  onRefresh={() => onRetryAccountPull(acc.id)}
                  labels={{
                    refresh: "Retry (Keep Edits)",
                    refreshing: `Pulling ${Math.max(1, acc.qboForReviewCount - acc.aqqruePulledCount)}...`,
                    updated: `${acc.qboForReviewCount}/${acc.qboForReviewCount} Synced`,
                  }}
                  className="h-7 rounded-lg bg-amber-600 px-2.5 text-[11px] font-semibold text-white hover:bg-amber-700"
                />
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
                  "flex flex-col gap-2.5 rounded-xl border border-amber-400/80 bg-background p-3.5 shadow-2xs transition-colors duration-150 ease-(--ease-out) hover:border-amber-500",
                  selectedTxId === tx.id && "ring-2 ring-amber-400/60",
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
                      onClick={() => onRecheckQboStatus(tx.id)}
                      className="h-7 rounded-lg bg-amber-700 px-2.5 text-[11px] text-white hover:bg-amber-800"
                    >
                      <RefreshCw className="size-3" />
                      Re-check QBO
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => onFinishMatchingQbo(tx.id)}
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
            const latestReply = [...(tx.clientMessages ?? [])]
              .reverse()
              .find((m) => m.sender === "client");
            const isSyncing = tx.readiness === "syncing_to_qbo";

            return (
              <article
                key={tx.id}
                className={cn(
                  "flex flex-col gap-2.5 rounded-xl border border-sky-300 bg-background p-3.5 shadow-2xs transition-colors duration-150 ease-(--ease-out) hover:border-sky-500",
                  selectedTxId === tx.id && "ring-2 ring-sky-400/50",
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
                          ? `${tx.splitLines?.length ?? 0} balanced lines ($${formatMoney(tx.amount)}) ready`
                          : tx.proposedAction === "match"
                            ? `Matched to ${tx.matchCandidates?.find((c) => c.id === tx.selectedMatchId)?.qboRef}`
                            : `Proposed: ${tx.proposedCategory}`}
                      </p>
                    )}
                  </div>
                </button>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <Button
                    size="sm"
                    disabled={isSyncing}
                    onClick={() => onApproveSingle(tx.id)}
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
          count={needsJudgmentTxs.length}
          tone="neutral"
          emptyText="No ambiguous matches or missing documents remaining."
        >
          {needsJudgmentTxs.map((tx) => {
            const isMatch = tx.proposedAction === "match";
            const isSplit = tx.proposedAction === "split";
            return (
              <article
                key={tx.id}
                className={cn(
                  "flex flex-col gap-2.5 rounded-xl border bg-background p-3.5 shadow-2xs transition-colors duration-150 ease-(--ease-out) hover:border-border-strong",
                  isSplit && !tx.reportAttached
                    ? "border-rose-300 dark:border-rose-900"
                    : "border-border",
                  selectedTxId === tx.id && "ring-2 ring-primary/40",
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
                            ? `Choose Match (${tx.matchCandidates?.length ?? 2})`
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
                        : "Ask Client or Edit →"}
                  </span>
                </button>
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
            const lastQ = [...(tx.clientMessages ?? [])]
              .reverse()
              .find((m) => m.sender === "accountant");
            return (
              <article
                key={tx.id}
                className={cn(
                  "flex flex-col gap-2.5 rounded-xl border border-border bg-background p-3.5 shadow-2xs transition-colors duration-150 ease-(--ease-out) hover:border-border-strong",
                  selectedTxId === tx.id && "ring-2 ring-primary/40",
                )}
              >
                <button
                  type="button"
                  onClick={() => onOpenTxDrawer(tx.id)}
                  className="flex w-full flex-col gap-2 text-left"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <AnimatedBadge status="neutral" size="sm" icon={<Clock className="size-3" />}>
                      {tx.askedAgoLabel ?? "Waiting"}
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
                    onClick={() => onSimulateReply(tx.id)}
                    className="h-7 rounded-lg px-2.5 text-[11px]"
                  >
                    <MessageSquare className="size-3" />
                    Simulate Reply
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onOpenTxDrawer(tx.id)}
                    className="h-7 rounded-lg px-2 text-[11px]"
                  >
                    Thread
                  </Button>
                </div>
              </article>
            );
          })}
        </KanbanColumn>
      </div>

      {/* Inline Recently Synced & Hold-to-Undo Strip */}
      {clearedTxs.length > 0 && (
        <section className="rounded-xl border border-border bg-card/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="size-4 text-primary" />
              <h3 className="text-xs font-semibold text-foreground">
                Verified in QuickBooks &ldquo;Categorized&rdquo; ({clearedTxs.length})
              </h3>
            </div>
            <span className="text-[11px] text-muted-foreground">
              Undo waits for QBO to confirm both unmatching the bank row and voiding the ledger
              entry.
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
            {clearedTxs.map((tx) => {
              const isUndoing = tx.readiness === "undoing_qbo";
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => onOpenTxDrawer(tx.id)}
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

                  {isUndoing ? (
                    <AnimatedBadge status="loading" size="sm">
                      Confirming Undo
                    </AnimatedBadge>
                  ) : (
                    <HoldActionButton
                      type="horizontal"
                      holdDuration={1100}
                      holdingLabel="Keep holding..."
                      completeLabel="Unmatching..."
                      onHoldComplete={() => onUndoSync(tx.id)}
                      className="h-7 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"
                      fillClassName="bg-rose-600/20"
                    >
                      <span className="inline-flex items-center gap-1">
                        <Undo2 className="size-3" />
                        Hold to Undo
                      </span>
                    </HoldActionButton>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

function KanbanColumn({
  title,
  count,
  tone,
  emptyText,
  children,
}: {
  title: string;
  count: number;
  tone: "amber" | "blue" | "neutral" | "muted";
  emptyText: string;
  children: React.ReactNode;
}) {
  const toneClass = {
    amber: "border-amber-300/70 bg-amber-50/40 dark:bg-amber-950/10",
    blue: "border-sky-300/70 bg-sky-50/40 dark:bg-sky-950/10",
    neutral: "border-border bg-card/70",
    muted: "border-border bg-card/40",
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
    <div className={cn("flex min-h-[340px] flex-col gap-2.5 rounded-2xl border p-3", toneClass)}>
      <div className="flex items-center justify-between px-1 py-0.5">
        <div className="flex items-center gap-1.5">
          {tone === "amber" && <AlertTriangle className="size-3.5 text-amber-700" />}
          <h2 className="text-xs font-semibold tracking-tight text-foreground">{title}</h2>
        </div>
        <span
          className={cn(
            "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
            badgeTone,
          )}
        >
          {count}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-2.5">
        {list.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border/80 p-5 text-center">
            <p className="text-[11px] leading-relaxed text-muted-foreground">{emptyText}</p>
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}
