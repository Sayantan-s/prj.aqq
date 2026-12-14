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
import { type Topic, toTopic } from "@/components/messenger/conversation";
import { parseContact } from "@/lib/bank-feed/contact";
import { Messenger } from "@/components/messenger/Messenger";
import {
  type ApiFailure,
  type ClientSummary,
  type IncomingMessage,
  listClientsOptions,
  listConversationsQueryKey,
  type ListConversationsResponse,
  unwrap,
} from "@/lib/api";
import { ERROR_STATUS } from "@/lib/bank-feed/error-status";
import { DEFAULT_PLACE, type Place } from "@/lib/bank-feed/place";
import { buildRoutineClusters, findRoutineCluster } from "@/lib/bank-feed/routine-clusters";
import { cn } from "@/lib/utils";
import {
  ApprovalOutcome,
  ErrorCode,
  UndoEffect,
  UndoOutcome,
  ViewMode,
} from "@/lib/bank-feed/enums";
import { AccountStrip } from "./AccountStrip";
import { FeedTable, type TableTab } from "./FeedTable";
import { formatMoney } from "@/lib/bank-feed/money";
import { InspectorDrawer } from "./InspectorDrawer";
import { KanbanBoard } from "./KanbanBoard";
import { SyncLogDrawer } from "./SyncLogDrawer";
import { CountSlot, SkeletonBlock, SkeletonText } from "@/components/shared/Skeleton";
import { AccountStripSkeleton, ClientListSkeleton, KanbanSkeleton } from "./skeletons";
import type { UndoActions } from "./UndoPanel";
import { useBankFeed } from "./use-bank-feed";
import { usePlace } from "./use-place";

const replyToastId = (transactionId: string) => `reply-${transactionId}`;
const matchToastId = (transactionId: string) => `match-${transactionId}`;

export function BankFeedWorkspace({ initialPlace }: { initialPlace: Place }) {
  const queryClient = useQueryClient();
  const [place, go] = usePlace(initialPlace);
  const { client: activeClientId, view: viewMode, account: selectedAccountId } = place;

  // Only for this visit. `place` is what is remembered for the next one.
  const [openRow, setOpenRow] = useState<{ clientId: string; transactionId: string } | null>(null);
  const [chatId, setChatId] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [tableTab, setTableTab] = useState<TableTab>("all");
  const [tableSearch, setTableSearch] = useState("");
  // Changes to start the table again, unsorted and at the top.
  const [tableRun, setTableRun] = useState(0);

  // Back can change the client under an open row, which belongs to the one being left.
  const openTransactionId = openRow?.clientId === activeClientId ? openRow.transactionId : null;
  const drawerOpen = openTransactionId !== null;
  // The drawer keeps showing its row while it closes.
  const [lastTransactionId, setLastTransactionId] = useState(openTransactionId);
  if (openTransactionId && openTransactionId !== lastTransactionId)
    setLastTransactionId(openTransactionId);
  const selectedTransactionId = openTransactionId ?? lastTransactionId;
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

  const accountFilteredTransactions =
    selectedAccountId === "all"
      ? feed.rows
      : feed.rows.filter((t) => t.accountId === selectedAccountId);
  const selectedTransaction = feed.rows.find((t) => t.id === selectedTransactionId) ?? null;
  const routineClusters = buildRoutineClusters(accountFilteredTransactions);
  const activeRoutineCluster = findRoutineCluster(routineClusters, selectedTransactionId);

  const chatRow = feed.rows.find((t) => t.id === chatId);
  const chatTopic =
    chatRow && activeClient
      ? toTopic(chatRow, activeClient)
      : openedTopic?.transactionId === chatId
        ? openedTopic
        : null;

  // Saves the row being left however that happens: closing it, opening another, or changing client.
  const saveRow = useEffectEvent((transactionId: string) => void feed.save(transactionId));
  useEffect(() => {
    if (openTransactionId) return () => saveRow(openTransactionId);
  }, [openTransactionId]);

  // An old link or a long absence can point at something that is gone.
  const clientGone = clientsQuery.isSuccess && !activeClient;
  const feedLoaded = !!activeClient && !feed.isPending && !feed.failure;
  const accountGone =
    feedLoaded &&
    selectedAccountId !== "all" &&
    !feed.accounts.some((a) => a.id === selectedAccountId);
  const rowGone = feedLoaded && drawerOpen && !selectedTransaction;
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

  const closeDrawer = () => setOpenRow(null);

  const handleSelectClient = (clientId: string) => {
    closeDrawer();
    go({ client: clientId, account: "all" });
  };

  const handleOpenRow = (clientId: string, transactionId: string) => {
    go({ client: clientId });
    setOpenRow({ clientId, transactionId });
    setChatOpen(false);
    dismissToast(replyToastId(transactionId));
    dismissToast(matchToastId(transactionId));
    dismissToast(`undo-${transactionId}`);
  };
  const handleOpenTransactionDrawer = (transactionId: string) =>
    handleOpenRow(activeClientId, transactionId);

  const handleOpenChat = (topic: Topic) => {
    dismissToast(replyToastId(topic.transactionId));
    setOpenedTopic(topic);
    closeDrawer();
    setChatId(topic.transactionId);
    setChatOpen(true);
  };
  const handleAskClient = (transactionId: string) => {
    const row = feed.rows.find((t) => t.id === transactionId);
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

  /** New rows are first in the table, unless a tab, search, sort or scroll is hiding them. */
  const handleShowNewRows = (clientId: string, accountId: string, transactionIds: string[]) => {
    closeDrawer();
    setLogOpen(false);
    setTableTab("all");
    setTableSearch("");
    setTableRun((run) => run + 1);
    go({ client: clientId, view: ViewMode.Table, account: accountId });
    feed.highlightNew(transactionIds);
  };

  const handleRetryAccountPull = async (accountId: string) => {
    const clientId = activeClientId;
    const { account, recoveredTransactions } = await feed.pull(accountId);
    const newIds = recoveredTransactions.map((t) => t.id);
    const toastId = `pull-${clientId}-${accountId}`;
    showToast({
      id: toastId,
      status: "success",
      title: `${account.name} synced (${account.aqqruePulledCount}/${account.qboForReviewCount})`,
      description:
        recoveredTransactions.length > 0
          ? `Recovered ${recoveredTransactions.length} missing row(s). Your in-progress edits were kept.`
          : "QuickBooks has no new rows.",
      ...(newIds.length > 0 && {
        duration: 10_000,
        action: {
          label: newIds.length === 1 ? "View new row" : `View ${newIds.length} new rows`,
          onClick: () => {
            dismissToast(toastId);
            handleShowNewRows(clientId, accountId, newIds);
          },
        },
      }),
    });
  };

  const handleProvidePayrollReport = async (transactionId: string) => {
    const transaction = await feed.attachReport(transactionId);
    if (!transaction) return;
    showToast({
      status: "success",
      title: `${transaction.cleanMerchant} CSV parsed via Saved Task`,
      description: `${transaction.splitLines.length} split lines balanced ($${formatMoney(transaction.amount)}). Ready to approve & sync.`,
    });
  };

  const handleApprove = async (transactionIds: string[], isBatch = false) => {
    if (transactionIds.length === 0) return false;
    const clientId = activeClientId;
    if (isBatch) setBatchSyncState("loading");
    const result = await feed.approve(transactionIds);
    if (isBatch) {
      setBatchSyncState(result && result.matchPendingCount === 0 ? "success" : "error");
      window.setTimeout(() => setBatchSyncState("idle"), 1800);
    }
    if (!result) return false;

    const stuck = result.results.find(
      (r) => r.outcome === ApprovalOutcome.MatchPending,
    )?.transaction;
    if (stuck) {
      showToast({
        id: matchToastId(stuck.id),
        status: "error",
        title: `${result.clearedCount} cleared · ${result.matchPendingCount} QBO match pending`,
        description: `${stuck.cleanMerchant} ${stuck.qboEntryId} is in QuickBooks, but its bank row didn't clear. Finish matching without recreating.`,
        duration: 0,
        action: { label: "Finish Match →", onClick: () => handleOpenRow(clientId, stuck.id) },
      });
      return true;
    }
    showToast({
      status: "success",
      title: `Cleared ${result.clearedCount} row(s) in QuickBooks`,
      description: 'Verified moved from QBO "For Review" → "Categorized".',
    });
    if (!isBatch) closeDrawer();
    return true;
  };

  const handleFinishMatchingQbo = async (transactionId: string) => {
    const transaction = await feed.finishMatch(transactionId);
    if (!transaction) return false;
    dismissToast(matchToastId(transactionId));
    showToast({
      status: "success",
      title: "Bank-feed match completed",
      description: `${transaction.cleanMerchant} linked to ${transaction.qboEntryId} and moved to Categorized.`,
    });
    closeDrawer();
    return true;
  };

  const handleRecheckQboStatus = async (transactionId: string) => {
    const transaction = await feed.recheck(transactionId);
    if (!transaction) return false;
    showToast({
      status: "success",
      title: "QBO clearance confirmed",
      description: `${transaction.qboEntryId} is verified in QBO Categorized (no duplicate posted).`,
    });
    closeDrawer();
    return true;
  };

  const handleUndoSync = async (transactionId: string, overwriteSyncToken?: string) => {
    const clientId = activeClientId;
    const result = await feed.undo(transactionId, overwriteSyncToken);
    if (!result) return;
    if (result.outcome === UndoOutcome.Undone) {
      showToast({
        status: "info",
        title: "Undo confirmed by QuickBooks",
        description:
          result.effect === UndoEffect.MatchRemoved
            ? "Bank row unmatched; the existing QuickBooks entry was left alone. Returned to Ready."
            : "Bank row unmatched and entry voided in QBO. Returned to Ready.",
      });
      return;
    }
    // The drawer already shows the reason, and a toast would cover its buttons.
    if (drawerOpen && selectedTransactionId === transactionId) return;
    const { cleanMerchant, qboEntryId } = result.transaction;
    showToast({
      id: `undo-${transactionId}`,
      status: "error",
      title: `${cleanMerchant} wasn't undone`,
      description:
        result.outcome === UndoOutcome.EditedInQbo
          ? `${qboEntryId} was edited in QuickBooks. Review the changes first.`
          : `${qboEntryId} is locked in QuickBooks. Nothing was changed.`,
      duration: 8000,
      action: { label: "Review →", onClick: () => handleOpenRow(clientId, transactionId) },
    });
  };

  const undoActions: UndoActions = {
    undo: handleUndoSync,
    acceptQboVersion: async (transactionId, syncToken) => {
      const result = await feed.acceptQboVersion(transactionId, syncToken);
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
    approveCorrection: async (transactionId) => {
      const transaction = await feed.approveCorrection(transactionId);
      if (!transaction?.correction) return;
      showToast({
        status: "success",
        title: `Correction posted (${transaction.correction.qboEntryId})`,
        description: `$${formatMoney(transaction.correction.amount)} moved to ${transaction.correction.toCategory}. The original entry is unchanged.`,
      });
    },
  };

  const handleResetDemo = async () => {
    if (!(await feed.reset())) return;
    go(DEFAULT_PLACE);
    setOpenRow(null);
    setLastTransactionId(null);
    setChatId(null);
    setChatOpen(false);
    setOpenedTopic(null);
    setLogOpen(false);
    setTableTab("all");
    setTableSearch("");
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
          viewMode === ViewMode.Table
            ? "flex min-h-screen flex-col md:h-screen md:overflow-hidden"
            : "min-h-screen",
        )}
      >
        {/* Top Bar */}
        <header className="sticky top-0 z-30 shrink-0 border-b border-border bg-background/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:flex-nowrap">
            {/* Left: Brand + Scoped Client Switcher (No "All Clients" filter on Kanban) */}
            {/* Every control is 32px tall with the same corners, and none is sized by the client's
                data, so changing clients moves nothing. */}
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
                  <p className="text-[11px] whitespace-nowrap text-muted-foreground">
                    Every bank line, accounted for.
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

            {/* Right: view switch + sync log */}
            <div className="flex min-w-0 items-center gap-2">
              <Tabs
                value={viewMode}
                onValueChange={(v) => go({ view: v as ViewMode })}
                variant="segment"
                className="min-w-0"
              >
                <TabsList className="rounded-lg text-muted-foreground">
                  <TabsTrigger
                    value="kanban"
                    icon={<Kanban className="size-3.5" />}
                    className="h-7 rounded-md px-2.5 py-0 text-xs"
                    indicatorClassName="rounded-md!"
                  >
                    Exception Kanban
                  </TabsTrigger>
                  <TabsTrigger
                    value="table"
                    icon={<Table2 className="size-3.5" />}
                    className="h-7 rounded-md px-2.5 py-0 text-xs"
                    indicatorClassName="rounded-md!"
                  >
                    Feed Table{" "}
                    <CountSlot value={accountFilteredTransactions.length} loading={isLoading} />
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => setLogOpen(true)}
                className="h-8 w-[130px] shrink-0 rounded-lg"
              >
                <Database className="size-3.5" />
                QBO Sync Log
              </Button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main
          className={cn(
            "mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 py-4 sm:px-6",
            viewMode === ViewMode.Table && "min-h-0 flex-1",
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

              {viewMode === ViewMode.Kanban ? (
                isLoading ? (
                  <KanbanSkeleton stats={activeClient?.stats} />
                ) : (
                  <KanbanBoard
                    // A question left open must not be answered for another client.
                    key={`${activeClientId}:${demoRun}`}
                    clientName={activeClient.name}
                    accounts={feed.accounts}
                    selectedAccountId={selectedAccountId}
                    transactions={accountFilteredTransactions}
                    selectedTransactionId={selectedTransactionId}
                    batchSyncState={batchSyncState}
                    onOpenTransactionDrawer={handleOpenTransactionDrawer}
                    onRetryAccountPull={(id) =>
                      // A failure has already been shown as a toast.
                      handleRetryAccountPull(id).then(
                        () => true,
                        () => false,
                      )
                    }
                    onApproveBatch={(ids) => handleApprove(ids, true)}
                    onApproveSingle={(id) => handleApprove([id])}
                    onFinishMatchingQbo={handleFinishMatchingQbo}
                    onRecheckQboStatus={handleRecheckQboStatus}
                    onAskClient={handleAskClient}
                    onUndoSync={(id) => void handleUndoSync(id)}
                    onSwitchToTable={() => go({ view: ViewMode.Table })}
                  />
                )
              ) : (
                <FeedTable
                  key={tableRun}
                  loading={isLoading}
                  tab={tableTab}
                  onTabChange={setTableTab}
                  query={tableSearch}
                  onQueryChange={setTableSearch}
                  accounts={feed.accounts}
                  selectedAccountId={selectedAccountId}
                  transactions={accountFilteredTransactions}
                  selectedTransactionId={selectedTransactionId}
                  newRowIds={feed.newRowIds}
                  justArrivedRowIds={feed.justArrivedRowIds}
                  batchSyncState={batchSyncState}
                  onOpenTransactionDrawer={handleOpenTransactionDrawer}
                  onRetryAccountPull={handleRetryAccountPull}
                  onToggleBulk={(id, checked) => feed.tick([id], checked)}
                  onToggleSelectAllReady={feed.tick}
                  onApproveBatch={(ids) => void handleApprove(ids, true)}
                />
              )}
            </>
          )}
        </main>

        {/* Slide-Over Inspector Drawer (shared by Kanban & Table) */}
        <InspectorDrawer
          transaction={selectedTransaction}
          account={feed.accounts.find((a) => a.id === selectedTransaction?.accountId)}
          clientContactName={activeClient?.contactName ?? "Client"}
          open={drawerOpen}
          onOpenChange={(open) => !open && closeDrawer()}
          onEdit={feed.edit}
          routineCluster={activeRoutineCluster}
          onSelectClusterRow={handleOpenTransactionDrawer}
          onApplyToCluster={(ids, patch, label) => {
            feed.editMany(ids, patch);
            showToast({
              status: "success",
              title: `Updated ${ids.length + 1} ${label} rows`,
              description: `Applied category "${patch.proposedCategory ?? ""}" across the cluster.`,
            });
          }}
          onApproveCluster={(ids) => void handleApprove(ids)}
          onAskClient={handleAskClient}
          onProvidePayrollReport={(id) => void handleProvidePayrollReport(id)}
          onApproveSingle={(id) => void handleApprove([id])}
          onFinishMatchingQbo={(id) => void handleFinishMatchingQbo(id)}
          onRecheckQboStatus={(id) => void handleRecheckQboStatus(id)}
          undoActions={undoActions}
        />

        {/* Optional QBO Sync Log & Mirror Drawer */}
        <SyncLogDrawer
          open={logOpen}
          onOpenChange={setLogOpen}
          onOpenTransactionDrawer={(transactionId) => {
            setLogOpen(false);
            handleOpenTransactionDrawer(transactionId);
          }}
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
          open={chatOpen}
          chatId={chatId}
          fallbackTopic={chatTopic}
          feedLoading={isLoading}
          onOpenChange={setChatOpen}
          onChatChange={setChatId}
          onNotify={handleIncomingMessage}
          onReview={handleOpenRow}
        />

        {/* Morphing Toast Island, clear of whatever else is in the same corner */}
        <AnimatedToastStack
          toasts={toasts}
          onDismiss={dismissToast}
          onPause={pause}
          onResume={resume}
          position="top-center"
          sound
          placement="fixed"
          maxVisible={4}
          className={cn(
            "bottom-20 sm:right-6",
            chatOpen && "lg:right-[432px] lg:bottom-6",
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
        {failure.error.code === ErrorCode.StateUnreadable && (
          <Button size="sm" variant="outline" onClick={onReset} className="rounded-lg">
            Reset demo
          </Button>
        )}
      </div>
    </div>
  );
}
