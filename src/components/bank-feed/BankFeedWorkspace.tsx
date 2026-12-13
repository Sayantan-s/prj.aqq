"use client";

import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronsUpDown,
  Database,
  Kanban,
  MessageSquare,
  Monitor,
  Table2,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  AnimatedToastStack,
  useAnimatedToastStack,
} from "@/components/motion/animated-toast-stack";
import { Button } from "@/components/motion/button/base";
import type { ButtonState } from "@/components/motion/button/stateful";
import { CommandPalette, type CommandItem } from "@/components/motion/command-palette";
import { Tabs, TabsList, TabsTrigger } from "@/components/motion/tabs";
import { TooltipProvider } from "@/components/motion/tooltip";
import { parseContact, type Topic, toTopic } from "@/components/messenger/conversation";
import { Messenger } from "@/components/messenger/Messenger";
import { forgetDrafts } from "@/components/messenger/saved-drafts";
import {
  type ApiFailure,
  type ClientSummary,
  type IncomingMessage,
  listClientsOptions,
  listConversationsQueryKey,
  type ListConversationsResponse,
  unwrap,
} from "@/lib/api";
import { ERROR_STATUS } from "@/lib/bank-feed/constants";
import { DEFAULT_PLACE, type Place, type ViewMode } from "@/lib/bank-feed/place";
import { cn } from "@/lib/utils";
import { AccountStrip } from "./AccountStrip";
import { FeedTable } from "./FeedTable";
import { formatMoney } from "./format";
import { InspectorDrawer } from "./InspectorDrawer";
import { KanbanBoard } from "./KanbanBoard";
import { SyncLogDrawer } from "./SyncLogDrawer";
import { CountSlot, SkeletonBlock, SkeletonText } from "./Skeleton";
import { AccountStripSkeleton, ClientListSkeleton, KanbanSkeleton } from "./skeletons";
import type { UndoActions } from "./UndoPanel";
import { useBankFeed } from "./use-bank-feed";
import { usePlace } from "./use-place";
import { forgetScroll, ScrollViewContext, useRememberedPageScroll } from "./use-remembered-scroll";

const replyToastId = (transactionId: string) => `reply-${transactionId}`;
const matchToastId = (transactionId: string) => `match-${transactionId}`;

export function BankFeedWorkspace({ initialPlace }: { initialPlace: Place }) {
  const queryClient = useQueryClient();
  const [place, go] = usePlace(initialPlace);
  const { client: activeClientId, view: viewMode, account: selectedAccountId } = place;
  const drawerOpen = place.row !== null;

  // Both panels keep what they were showing while they close, and for the next time they open.
  const [lastRow, setLastRow] = useState(place.row);
  if (place.row && place.row !== lastRow) setLastRow(place.row);
  const [lastChat, setLastChat] = useState(place.chat);
  if (place.chat && place.chat !== lastChat) setLastChat(place.chat);
  const selectedTxId = place.row ?? lastRow;
  const chatId = place.chat ?? lastChat ?? "inbox";
  // A chat with no messages yet isn't on the server, so keep what it was opened about.
  const [openedTopic, setOpenedTopic] = useState<Topic | null>(null);

  const [clientPaletteOpen, setClientPaletteOpen] = useState(false);
  const [narrowOverride, setNarrowOverride] = useState(false);
  const [batchSyncState, setBatchSyncState] = useState<ButtonState>("idle");
  // Changes on reset, to clear what the messenger remembers.
  const [demoRun, setDemoRun] = useState(0);

  const { toasts, showToast, dismissToast, pause, resume } = useAnimatedToastStack({
    defaultDuration: 5200,
    limit: 4,
  });

  const showFailure = ({ error, requestId }: ApiFailure) =>
    showToast({
      status: "error",
      title: error.message,
      // Only worth quoting when the server broke; otherwise the message says it all.
      description: ERROR_STATUS[error.code] >= 500 ? `Reference: ${requestId}` : undefined,
      duration: 8000,
    });

  const clientsQuery = useQuery({ ...listClientsOptions(), select: unwrap });
  const clients = clientsQuery.data ?? [];
  const activeClient = clients.find((c) => c.id === activeClientId);
  const feed = useBankFeed(activeClientId, showFailure);

  const accountFilteredTxs =
    selectedAccountId === "all"
      ? feed.rows
      : feed.rows.filter((t) => t.accountId === selectedAccountId);
  const selectedTx = feed.rows.find((t) => t.id === selectedTxId) ?? null;

  const chatRow = feed.rows.find((t) => t.id === chatId);
  const chatTopic =
    chatRow && activeClient
      ? toTopic(chatRow, activeClient)
      : openedTopic?.transactionId === chatId
        ? openedTopic
        : null;

  // Saves the row being left however that happens: closing it, opening another, or going Back.
  const saveRow = useEffectEvent((txId: string) => void feed.save(txId));
  useEffect(() => {
    const txId = place.row;
    if (txId) return () => saveRow(txId);
  }, [place.row]);

  // An old link or a long absence can point at something that is gone.
  const clientGone = clientsQuery.isSuccess && !activeClient;
  const feedLoaded = !!activeClient && !feed.isPending && !feed.failure;
  const accountGone =
    feedLoaded &&
    selectedAccountId !== "all" &&
    !feed.accounts.some((a) => a.id === selectedAccountId);
  const rowGone = feedLoaded && drawerOpen && !selectedTx;
  const leaveGonePlace = useEffectEvent(() => {
    if (clientGone) go({ client: DEFAULT_PLACE.client }, { replace: true });
    else
      go(
        { ...(accountGone && { account: "all" }), ...(rowGone && { row: null }) },
        { replace: true },
      );
  });
  useEffect(() => {
    if (clientGone || accountGone || rowGone) leaveGonePlace();
  }, [clientGone, accountGone, rowGone]);

  const scrollView = feedLoaded
    ? [
        activeClientId,
        viewMode,
        selectedAccountId,
        viewMode === "table" ? [place.tab, place.q] : [],
      ]
        .flat()
        .join("|")
    : null;
  useRememberedPageScroll(scrollView);

  const syncFaultClientIds = clients
    .filter((c) => c.stats.incompleteAccountCount > 0)
    .map((c) => c.id);

  const handleSelectClient = (clientId: string) =>
    go({ client: clientId, account: "all", row: null });

  const handleOpenRow = (clientId: string, txId: string) => {
    go({ client: clientId, row: txId, chat: null });
    dismissToast(replyToastId(txId));
    dismissToast(matchToastId(txId));
    dismissToast(`undo-${txId}`);
  };
  const handleOpenTxDrawer = (txId: string) => handleOpenRow(activeClientId, txId);

  const closeDrawer = () => go({ row: null });

  const handleOpenChat = (topic: Topic) => {
    dismissToast(replyToastId(topic.transactionId));
    setOpenedTopic(topic);
    go({ row: null, chat: topic.transactionId });
  };
  const handleAskClient = (txId: string) => {
    const row = feed.rows.find((t) => t.id === txId);
    if (row && activeClient) handleOpenChat(toTopic(row, activeClient));
  };

  const handleIncomingMessage = ({
    clientId,
    clientName,
    merchant,
    message,
    transactionId,
  }: IncomingMessage) => {
    const topic = (
      queryClient.getQueryData<ListConversationsResponse>(listConversationsQueryKey())?.data ?? []
    ).find((c) => c.transactionId === transactionId);
    showToast({
      id: replyToastId(transactionId),
      status: "info",
      title: `${parseContact(message.senderName).name} replied on ${merchant}`,
      description: clientId === activeClientId ? message.text : `${clientName}: ${message.text}`,
      duration: 10_000,
      action: topic && { label: "Open chat", onClick: () => handleOpenChat(topic) },
    });
  };

  const handleRetryAccountPull = async (accountId: string) => {
    const { account, recoveredTransactions } = await feed.pull(accountId);
    showToast({
      status: "success",
      title: `${account.name} synced (${account.aqqruePulledCount}/${account.qboForReviewCount})`,
      description:
        recoveredTransactions.length > 0
          ? `Recovered ${recoveredTransactions.length} missing row(s). Your in-progress edits were kept.`
          : "QuickBooks has no new rows.",
    });
  };

  const handleProvidePayrollReport = async (txId: string) => {
    const tx = await feed.attachReport(txId);
    if (!tx) return;
    showToast({
      status: "success",
      title: `${tx.cleanMerchant} CSV parsed via Saved Task`,
      description: `${tx.splitLines.length} split lines balanced ($${formatMoney(tx.amount)}). Ready to approve & sync.`,
    });
  };

  const handleApprove = async (txIds: string[], isBatch = false) => {
    if (txIds.length === 0) return;
    const clientId = activeClientId;
    if (isBatch) setBatchSyncState("loading");
    const result = await feed.approve(txIds);
    if (isBatch) {
      setBatchSyncState(result && result.matchPendingCount === 0 ? "success" : "error");
      window.setTimeout(() => setBatchSyncState("idle"), 1800);
    }
    if (!result) return;

    const stuck = result.results.find((r) => r.outcome === "match_pending")?.transaction;
    if (stuck) {
      showToast({
        id: matchToastId(stuck.id),
        status: "error",
        title: `${result.clearedCount} cleared · ${result.matchPendingCount} QBO match pending`,
        description: `${stuck.cleanMerchant} ${stuck.qboEntryId} is in QuickBooks, but its bank row didn't clear. Finish matching without recreating.`,
        duration: 0,
        action: { label: "Finish Match →", onClick: () => handleOpenRow(clientId, stuck.id) },
      });
      return;
    }
    showToast({
      status: "success",
      title: `Cleared ${result.clearedCount} row(s) in QuickBooks`,
      description: 'Verified moved from QBO "For Review" → "Categorized".',
    });
    if (!isBatch) closeDrawer();
  };

  const handleFinishMatchingQbo = async (txId: string) => {
    const tx = await feed.finishMatch(txId);
    if (!tx) return;
    dismissToast(matchToastId(txId));
    showToast({
      status: "success",
      title: "Bank-feed match completed",
      description: `${tx.cleanMerchant} linked to ${tx.qboEntryId} and moved to Categorized.`,
    });
    closeDrawer();
  };

  const handleRecheckQboStatus = async (txId: string) => {
    const tx = await feed.recheck(txId);
    if (!tx) return;
    showToast({
      status: "success",
      title: "QBO clearance confirmed",
      description: `${tx.qboEntryId} is verified in QBO Categorized (no duplicate posted).`,
    });
    closeDrawer();
  };

  const handleUndoSync = async (txId: string, overwriteSyncToken?: string) => {
    const clientId = activeClientId;
    const result = await feed.undo(txId, overwriteSyncToken);
    if (!result) return;
    if (result.outcome === "undone") {
      showToast({
        status: "info",
        title: "Undo confirmed by QuickBooks",
        description:
          result.effect === "match_removed"
            ? "Bank row unmatched; the existing QuickBooks entry was left alone. Returned to Ready."
            : "Bank row unmatched and entry voided in QBO. Returned to Ready.",
      });
      return;
    }
    // The drawer already shows the reason, and a toast would cover its buttons.
    if (drawerOpen && selectedTxId === txId) return;
    const { cleanMerchant, qboEntryId } = result.transaction;
    showToast({
      id: `undo-${txId}`,
      status: "error",
      title: `${cleanMerchant} wasn't undone`,
      description:
        result.outcome === "edited_in_qbo"
          ? `${qboEntryId} was edited in QuickBooks. Review the changes first.`
          : `${qboEntryId} is locked in QuickBooks. Nothing was changed.`,
      duration: 8000,
      action: { label: "Review →", onClick: () => handleOpenRow(clientId, txId) },
    });
  };

  const undoActions: UndoActions = {
    undo: handleUndoSync,
    acceptQboVersion: async (txId, syncToken) => {
      const result = await feed.acceptQboVersion(txId, syncToken);
      if (!result) return;
      showToast(
        result.accepted
          ? {
              status: "success",
              title: "Kept the QuickBooks version",
              description: `${result.transaction.cleanMerchant} now matches QuickBooks and stays cleared.`,
            }
          : {
              status: "error",
              title: "QuickBooks changed again",
              description: "Nothing was updated. Review the latest changes.",
            },
      );
    },
    saveCorrection: feed.saveCorrection,
    discardCorrection: feed.discardCorrection,
    approveCorrection: async (txId) => {
      const tx = await feed.approveCorrection(txId);
      if (!tx?.correction) return;
      showToast({
        status: "success",
        title: `Correction posted (${tx.correction.qboEntryId})`,
        description: `$${formatMoney(tx.correction.amount)} moved to ${tx.correction.toCategory}. The original entry is unchanged.`,
      });
    },
  };

  const handleResetDemo = async () => {
    if (!(await feed.reset())) return;
    go(DEFAULT_PLACE);
    setLastRow(null);
    setLastChat(null);
    setOpenedTopic(null);
    forgetDrafts();
    forgetScroll();
    setDemoRun((run) => run + 1);
    showToast({
      status: "info",
      title: "Demo reset",
      description: "Restored initial QuickBooks & client scenarios.",
    });
  };

  const resetDemoRef = useRef(handleResetDemo);
  useEffect(() => {
    resetDemoRef.current = handleResetDemo;
  });

  useEffect(() => {
    const held = new Set<string>();
    let chordExpiresAt = 0;

    const normalizeKey = (e: KeyboardEvent) => {
      if (e.code === "KeyR") return "r";
      if (e.code === "KeyD") return "d";
      return e.key.toLowerCase();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = normalizeKey(e);
      if (k !== "r" && k !== "d") return;

      if (e.ctrlKey && !e.metaKey && !e.altKey) {
        if (!e.repeat) held.add(k);
        if (k === "r") {
          e.preventDefault();
          chordExpiresAt = Date.now() + 1000;
        }
        const bothHeld = held.has("r") && held.has("d");
        const chordHit = k === "d" && Date.now() <= chordExpiresAt;
        if (bothHeld || chordHit) {
          e.preventDefault();
          held.clear();
          chordExpiresAt = 0;
          void resetDemoRef.current();
        }
      } else if (k === "d" && Date.now() <= chordExpiresAt) {
        e.preventDefault();
        held.clear();
        chordExpiresAt = 0;
        void resetDemoRef.current();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Control") {
        held.clear();
        return;
      }
      held.delete(normalizeKey(e));
    };

    const onBlur = () => {
      held.clear();
      chordExpiresAt = 0;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  const isLoading = !activeClient || feed.isPending;
  const loadFailure =
    (clientsQuery.isLoadingError ? clientsQuery.error : null) ??
    // Until the clients are here, this could be a client that doesn't exist, which fixes itself.
    (activeClient ? feed.failure : null);

  const clientCommandItems = clients
    .map((client) => toCommandItem(client, client.id === activeClientId, handleSelectClient))
    .toSorted((a, b) => a.priority - b.priority)
    .map(({ item }) => item);

  return (
    <TooltipProvider delay={160} skipDelay={300}>
      {!narrowOverride && (
        <section
          aria-label="Switch to desktop view"
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 p-6 backdrop-blur-md md:hidden"
        >
          <div className="flex w-full max-w-sm flex-col items-center rounded-2xl border border-border bg-card p-6 text-center shadow-[0_16px_44px_-12px_rgb(0_0_0/0.2)]">
            <div className="flex size-12 items-center justify-center rounded-xl border border-primary/30 bg-gradient-to-br from-primary/20 to-emerald-500/10 text-primary">
              <Monitor className="size-6" />
            </div>
            <div className="mt-4 flex items-center gap-1.5">
              <span className="text-xs font-semibold tracking-tight text-foreground">Aqqrue</span>
              <span className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                Bank Feed
              </span>
            </div>
            <h2 className="mt-2 text-base font-semibold tracking-tight text-foreground">
              Switch to desktop view
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              The 4-column exception Kanban, account strip, and QuickBooks ledger inspector require
              a viewport of <strong>768px or wider</strong>.
            </p>
            <div className="mt-4 w-full rounded-lg border border-border bg-background px-3 py-2 text-[11px] text-muted-foreground">
              Expand your browser window or open this workspace on a tablet/desktop screen.
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setNarrowOverride(true)}
              className="mt-3 text-[11px] text-muted-foreground hover:text-foreground"
            >
              Continue in compact view anyway
            </Button>
          </div>
        </section>
      )}

      <div
        className={cn(
          "bg-background text-foreground",
          viewMode === "table"
            ? "flex min-h-screen flex-col md:h-screen md:overflow-hidden"
            : "min-h-screen",
        )}
      >
        {/* Top Bar */}
        <header className="sticky top-0 z-30 shrink-0 border-b border-border bg-background/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 xl:flex-nowrap">
            {/* Left: Brand + Scoped Client Switcher (No "All Clients" filter on Kanban) */}
            {/* Nothing in the header is sized by its text, so changing clients moves nothing. */}
            <div className="flex w-full flex-wrap items-center gap-3 sm:flex-nowrap lg:w-auto lg:max-w-[616px] lg:min-w-0 lg:flex-1">
              <div className="flex shrink-0 items-center gap-2.5">
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground shadow-xs">
                  A
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold tracking-tight text-foreground">
                      Aqqrue
                    </span>
                    <span className="rounded border border-border bg-card px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                      Bank Feed
                    </span>
                  </div>
                  <p className="w-[208px] truncate text-[11px] text-muted-foreground">
                    {activeClient?.modeLabel ?? <SkeletonText className="shimmer w-40" />}
                  </p>
                </div>
              </div>

              <div className="hidden h-6 w-px shrink-0 bg-border sm:block" />

              {/* Searchable Priority-Grouped Client Switcher (scales to 10-50+ clients) */}
              <button
                type="button"
                aria-label="Switch client"
                onClick={() => setClientPaletteOpen(true)}
                className="flex h-8 w-full min-w-0 press items-center gap-2 rounded-lg border border-border bg-card/70 px-2.5 text-xs font-semibold text-foreground transition-colors hover:border-border-strong hover:bg-card sm:w-auto sm:flex-1"
              >
                <Building2 className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate text-left">
                  {activeClient?.name ?? <SkeletonText className="shimmer w-28" />}
                </span>
                {!activeClient && <SkeletonBlock className="shimmer h-[19px] w-14 rounded-full" />}
                {activeClient && activeClient.stats.incompleteAccountCount > 0 && (
                  <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 tabular-nums dark:text-amber-300">
                    {activeClient.stats.pulledCount}/{activeClient.stats.qboForReviewCount}
                  </span>
                )}
                <kbd className="hidden rounded border border-border bg-background px-1 py-0.5 font-sans text-[10px] font-medium text-muted-foreground min-[1360px]:inline-block sm:max-xl:inline-block">
                  ⌘K
                </kbd>
                <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
              </button>
            </div>

            {/* Center: Kanban vs Table Dual-Mode Tabs */}
            <Tabs
              value={viewMode}
              onValueChange={(v) => go({ view: v as ViewMode })}
              variant="segment"
              className="shrink-0 lg:order-last lg:w-full xl:order-none xl:w-auto"
            >
              <TabsList>
                <TabsTrigger value="kanban" icon={<Kanban className="size-3.5" />}>
                  Exception Kanban
                </TabsTrigger>
                <TabsTrigger value="table" icon={<Table2 className="size-3.5" />}>
                  Feed Table <CountSlot value={accountFilteredTxs.length} loading={isLoading} />
                </TabsTrigger>
              </TabsList>
            </Tabs>

            {/* Right: Sync Gaps Pill + Client Reply Pill + Demo Simulator + QBO Sync Log */}
            <div className="relative flex shrink-0 items-center gap-2">
              {/* Keeps its place once every fault is fixed. */}
              <div className="h-8 w-[136px]">
                {clientsQuery.isPending && (
                  <SkeletonBlock className="shimmer size-full rounded-full" />
                )}
                {syncFaultClientIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const curIdx = syncFaultClientIds.indexOf(activeClientId);
                      const nextClientId =
                        syncFaultClientIds[(curIdx + 1) % syncFaultClientIds.length];
                      handleSelectClient(nextClientId);
                    }}
                    className="flex size-full press items-center justify-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-800 tabular-nums hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                  >
                    <AlertTriangle className="size-3.5" />
                    Sync Faults: {syncFaultClientIds.length}
                  </button>
                )}
              </div>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => go({ log: true })}
                className="h-8 w-[130px] rounded-lg"
              >
                <Database className="size-3.5" />
                QBO Sync Log
              </Button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <ScrollViewContext value={scrollView}>
          <main
            className={cn(
              "mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 py-4 sm:px-6",
              viewMode === "table" && "min-h-0 flex-1",
            )}
          >
            {loadFailure ? (
              <FeedError
                failure={loadFailure}
                onRetry={() => void queryClient.invalidateQueries()}
                onReset={() => void handleResetDemo()}
              />
            ) : (
              <>
                <div className="shrink-0">
                  {isLoading ? (
                    <AccountStripSkeleton stats={activeClient?.stats} />
                  ) : (
                    <AccountStrip
                      key={`${activeClientId}:${demoRun}`}
                      accounts={feed.accounts}
                      selectedAccountId={selectedAccountId}
                      onSelectAccount={(account) => go({ account })}
                      onRetryAccountPull={handleRetryAccountPull}
                    />
                  )}
                </div>

                {viewMode === "kanban" ? (
                  isLoading ? (
                    <KanbanSkeleton stats={activeClient?.stats} />
                  ) : (
                    <KanbanBoard
                      clientName={activeClient.name}
                      accounts={feed.accounts}
                      selectedAccountId={selectedAccountId}
                      transactions={accountFilteredTxs}
                      selectedTxId={selectedTxId}
                      batchSyncState={batchSyncState}
                      onOpenTxDrawer={handleOpenTxDrawer}
                      onRetryAccountPull={handleRetryAccountPull}
                      onApproveBatch={(ids) => void handleApprove(ids, true)}
                      onApproveSingle={(id) => void handleApprove([id])}
                      onFinishMatchingQbo={(id) => void handleFinishMatchingQbo(id)}
                      onRecheckQboStatus={(id) => void handleRecheckQboStatus(id)}
                      onAskClient={handleAskClient}
                      onUndoSync={(id) => void handleUndoSync(id)}
                      onSwitchToTable={() => go({ view: "table" })}
                    />
                  )
                ) : (
                  <FeedTable
                    loading={isLoading}
                    tab={place.tab}
                    onTabChange={(tab) => go({ tab })}
                    query={place.q}
                    onQueryChange={(q) => go({ q })}
                    accounts={feed.accounts}
                    selectedAccountId={selectedAccountId}
                    transactions={accountFilteredTxs}
                    selectedTxId={selectedTxId}
                    batchSyncState={batchSyncState}
                    onOpenTxDrawer={handleOpenTxDrawer}
                    onRetryAccountPull={handleRetryAccountPull}
                    onToggleBulk={(id, checked) => feed.tick([id], checked)}
                    onToggleSelectAllReady={feed.tick}
                    onApproveBatch={(ids) => void handleApprove(ids, true)}
                  />
                )}
              </>
            )}
          </main>
        </ScrollViewContext>

        {/* Slide-Over Inspector Drawer (shared by Kanban & Table) */}
        <InspectorDrawer
          tx={selectedTx}
          account={feed.accounts.find((a) => a.id === selectedTx?.accountId)}
          clientContactName={activeClient?.contactName ?? "Client"}
          open={drawerOpen}
          onOpenChange={(open) => !open && closeDrawer()}
          onEdit={feed.edit}
          onAskClient={handleAskClient}
          onProvidePayrollReport={(id) => void handleProvidePayrollReport(id)}
          onApproveSingle={(id) => void handleApprove([id])}
          onFinishMatchingQbo={(id) => void handleFinishMatchingQbo(id)}
          onRecheckQboStatus={(id) => void handleRecheckQboStatus(id)}
          undoActions={undoActions}
        />

        {/* Optional QBO Sync Log & Mirror Drawer */}
        <SyncLogDrawer
          open={place.log}
          onOpenChange={(log) => go({ log })}
          clientName={activeClient?.name ?? ""}
          accounts={feed.accounts}
          transactions={feed.rows}
          logs={feed.logs}
          stats={activeClient?.stats}
          loading={isLoading}
          logsLoading={feed.logsPending}
        />

        {/* Priority-Grouped Searchable Client Palette (Cmd+K) */}
        <CommandPalette
          items={clientCommandItems}
          loading={clientsQuery.isPending ? <ClientListSkeleton /> : undefined}
          open={clientPaletteOpen}
          onOpenChange={setClientPaletteOpen}
          shortcut="k"
          recent="aqqrue-client-switcher"
          placeholder="Search 12 clients by name, sync fault, match, check, or reply..."
          emptyMessage="No clients match that search."
        />

        <Messenger
          key={demoRun}
          activeClientId={activeClientId}
          open={place.chat !== null}
          chatId={chatId === "inbox" ? null : chatId}
          fallbackTopic={chatTopic}
          feedLoading={isLoading}
          onOpenChange={(open) => go({ chat: open ? chatId : null })}
          onChatChange={(id) => go({ chat: id ?? "inbox" })}
          onNotify={handleIncomingMessage}
          onReview={handleOpenRow}
        />

        {/* Morphing Toast Island, clear of whatever else is in the same corner */}
        <AnimatedToastStack
          toasts={toasts}
          onDismiss={dismissToast}
          onPause={pause}
          onResume={resume}
          position="top-left"
          sound
          placement="fixed"
          maxVisible={4}
          className={cn(
            "bottom-20 sm:right-6",
            place.chat !== null && "lg:right-[432px] lg:bottom-6",
            drawerOpen && "lg:right-[584px] lg:bottom-6",
          )}
        />
      </div>
    </TooltipProvider>
  );
}

function toCommandItem(
  client: ClientSummary,
  isActive: boolean,
  onSelect: (clientId: string) => void,
): { priority: number; item: CommandItem } {
  const { stats } = client;
  const replies = stats.unreadReplyCount;
  const hasSyncFault = stats.incompleteAccountCount > 0;
  const hasCheckFault = stats.qboFaultCount > 0;
  const hasMatchChoice = stats.matchChoiceCount > 0;
  const isP0 = hasSyncFault || hasCheckFault;
  const isP1 = !isP0 && (replies > 0 || stats.needsInputCount > 0 || hasMatchChoice);

  const pills = [
    hasSyncFault && `${stats.pulledCount}/${stats.qboForReviewCount} sync`,
    hasCheckFault && "Check",
    hasMatchChoice && "Match",
    replies > 0 && `${replies} reply`,
  ].filter(Boolean);

  return {
    priority: isP0 ? 0 : isP1 ? 1 : 2,
    item: {
      id: `client-${client.id}`,
      label: client.name,
      group: isP0
        ? "P0 · Sync & QBO Check Faults"
        : isP1
          ? "P1 · Client Replies & Review"
          : "Healthy · Routine Feeds",
      icon: isP0 ? AlertTriangle : isP1 ? MessageSquare : CheckCircle2,
      keywords: [
        client.contactName,
        client.modeLabel,
        hasSyncFault ? "sync fault incomplete pull" : "",
        hasCheckFault ? "approve check qbo fault" : "",
        hasMatchChoice ? "choose match" : "",
        replies > 0 ? "client reply unread" : "",
      ].filter(Boolean),
      badge:
        pills.length > 0 ? (
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[10px] font-semibold",
              isP0
                ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                : "bg-sky-500/15 text-sky-800 dark:text-sky-300",
            )}
          >
            {pills.join(" · ")}
          </span>
        ) : (
          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:text-emerald-300">
            {stats.pulledCount} OK
          </span>
        ),
      hint: isActive ? "Active" : `${stats.pulledCount} rows`,
      onSelect: () => onSelect(client.id),
    },
  };
}

function FeedError({
  failure,
  onRetry,
  onReset,
}: {
  failure: ApiFailure;
  onRetry: () => void;
  onReset: () => void;
}) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-6 py-24 text-center">
      <AlertTriangle className="size-5 text-amber-600" />
      <div>
        <p className="text-sm font-semibold text-foreground">The bank feed didn&rsquo;t load</p>
        <p className="mt-1 text-xs text-muted-foreground">{failure.error.message}</p>
        <p className="mt-1 font-mono text-[10px] text-muted-foreground">{failure.requestId}</p>
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={onRetry} className="rounded-lg">
          Try again
        </Button>
        {failure.error.code === "STATE_UNREADABLE" && (
          <Button size="sm" variant="outline" onClick={onReset} className="rounded-lg">
            Reset demo
          </Button>
        )}
      </div>
    </div>
  );
}
