"use client";

import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronsUpDown,
  Database,
  Kanban,
  MessageSquare,
  RotateCcw,
  Table2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AnimatedToastStack,
  useAnimatedToastStack,
} from "@/components/motion/animated-toast-stack";
import { Button } from "@/components/motion/button/base";
import type { ButtonState } from "@/components/motion/button/stateful";
import { CommandPalette, type CommandItem } from "@/components/motion/command-palette";
import { Tabs, TabsList, TabsTrigger } from "@/components/motion/tabs";
import { TooltipProvider } from "@/components/motion/tooltip";
import {
  CLIENT_PROFILES,
  INITIAL_ACCOUNTS,
  INITIAL_SYNC_LOGS,
  INITIAL_TRANSACTIONS,
  MISSING_SYNC_ROWS,
} from "@/lib/mock-data";
import type { BankAccount, BankTransaction, SyncEventLog } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AccountStrip } from "./AccountStrip";
import { FeedTable } from "./FeedTable";
import { InspectorDrawer } from "./InspectorDrawer";
import { KanbanBoard } from "./KanbanBoard";
import { SyncLogDrawer } from "./SyncLogDrawer";

type ViewMode = "kanban" | "table";

export function BankFeedWorkspace() {
  const [activeClientId, setActiveClientId] = useState<string>("acme");
  const [viewMode, setViewMode] = useState<ViewMode>("kanban");
  const [selectedAccountId, setSelectedAccountId] = useState<string | "all">("all");

  const [accountsByClient, setAccountsByClient] =
    useState<Record<string, BankAccount[]>>(INITIAL_ACCOUNTS);
  const [transactions, setTransactions] = useState<BankTransaction[]>(INITIAL_TRANSACTIONS);
  const transactionsRef = useRef<BankTransaction[]>(transactions);
  useEffect(() => {
    transactionsRef.current = transactions;
  }, [transactions]);
  const [logs, setLogs] = useState<SyncEventLog[]>(INITIAL_SYNC_LOGS);

  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [syncLogOpen, setSyncLogOpen] = useState(false);
  const [clientPaletteOpen, setClientPaletteOpen] = useState(false);
  const [demoMenuOpen, setDemoMenuOpen] = useState(false);
  const [batchSyncState, setBatchSyncState] = useState<ButtonState>("idle");

  const { toasts, showToast, dismissToast, pause, resume } = useAnimatedToastStack({
    defaultDuration: 5200,
    limit: 4,
  });

  const activeClient = CLIENT_PROFILES.find((c) => c.id === activeClientId) ?? CLIENT_PROFILES[0];
  const clientAccounts = accountsByClient[activeClientId] ?? [];

  const clientTxs = useMemo(
    () => transactions.filter((t) => t.clientId === activeClientId),
    [transactions, activeClientId],
  );

  const accountFilteredTxs = useMemo(() => {
    if (selectedAccountId === "all") return clientTxs;
    return clientTxs.filter((t) => t.accountId === selectedAccountId);
  }, [clientTxs, selectedAccountId]);

  const selectedTx = useMemo(
    () => transactions.find((t) => t.id === selectedTxId) ?? null,
    [transactions, selectedTxId],
  );

  // Count unread client replies across all clients + active client
  const unreadRepliesByClient = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const tx of transactions) {
      if (tx.readiness === "client_replied") {
        counts[tx.clientId] = (counts[tx.clientId] ?? 0) + 1;
      }
    }
    return counts;
  }, [transactions]);

  const totalUnreadReplies = Object.values(unreadRepliesByClient).reduce((a, b) => a + b, 0);
  const firstUnreadReplyTx = transactions.find((t) => t.readiness === "client_replied") ?? null;

  const clientStatusMeta = useMemo(() => {
    const meta: Record<
      string,
      {
        pulled: number;
        qbo: number;
        hasSyncFault: boolean;
        hasMatchChoice: boolean;
        hasCheckFault: boolean;
        needsInput: number;
      }
    > = {};

    for (const c of CLIENT_PROFILES) {
      const accs = accountsByClient[c.id] ?? [];
      const pulled = accs.reduce((s, a) => s + a.aqqruePulledCount, 0);
      const qbo = accs.reduce((s, a) => s + a.qboForReviewCount, 0);
      const hasSyncFault = accs.some((a) => a.syncStatus === "incomplete_pull");
      const txs = transactions.filter((t) => t.clientId === c.id);
      meta[c.id] = {
        pulled,
        qbo,
        hasSyncFault,
        hasMatchChoice: txs.some((t) => t.readiness === "needs_choice"),
        hasCheckFault: txs.some((t) => t.readiness === "partial_qbo_match_pending"),
        needsInput: txs.filter(
          (t) =>
            t.readiness === "waiting_on_client" ||
            (t.readiness === "missing_document" && t.proposedAction !== "split"),
        ).length,
      };
    }
    return meta;
  }, [accountsByClient, transactions]);

  const syncFaultClientIds = CLIENT_PROFILES.filter(
    (c) => clientStatusMeta[c.id]?.hasSyncFault,
  ).map((c) => c.id);

  const clientCommandItems = useMemo<CommandItem[]>(() => {
    const scored = CLIENT_PROFILES.map((client) => {
      const meta = clientStatusMeta[client.id];
      const unread = unreadRepliesByClient[client.id] ?? 0;
      const isP0 = Boolean(meta?.hasSyncFault || meta?.hasCheckFault);
      const isP1 = !isP0 && (unread > 0 || (meta?.needsInput ?? 0) > 0 || meta?.hasMatchChoice);
      const priority = isP0 ? 0 : isP1 ? 1 : 2;
      const group = isP0
        ? "P0 · Sync & QBO Check Faults"
        : isP1
          ? "P1 · Client Replies & Review"
          : "Healthy · Routine Feeds";

      const pills: string[] = [];
      if (meta?.hasSyncFault) pills.push(`${meta.pulled}/${meta.qbo} sync`);
      if (meta?.hasCheckFault) pills.push("Check");
      if (meta?.hasMatchChoice) pills.push("Match");
      if (unread > 0) pills.push(`${unread} reply`);

      return {
        priority,
        item: {
          id: `client-${client.id}`,
          label: client.name,
          group,
          icon: isP0 ? AlertTriangle : isP1 ? MessageSquare : CheckCircle2,
          keywords: [
            client.contactName,
            client.modeLabel,
            meta?.hasSyncFault ? "sync fault incomplete pull" : "",
            meta?.hasCheckFault ? "approve check qbo fault" : "",
            meta?.hasMatchChoice ? "choose match" : "",
            unread > 0 ? "client reply unread" : "",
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
                {meta?.pulled ?? 0} OK
              </span>
            ),
          hint: client.id === activeClientId ? "Active" : `${meta?.pulled ?? 0} rows`,
          onSelect: () => handleSelectClient(client.id),
        } satisfies CommandItem,
      };
    });

    scored.sort((a, b) => a.priority - b.priority);
    return scored.map((s) => s.item);
  }, [activeClientId, clientStatusMeta, unreadRepliesByClient]);

  const appendLog = (
    clientId: string,
    actor: SyncEventLog["actor"],
    title: string,
    detail: string,
  ) => {
    setLogs((prev) => [
      {
        id: `log-${Date.now()}-${Math.random()}`,
        timestamp: "Just now",
        clientId,
        actor,
        title,
        detail,
      },
      ...prev,
    ]);
  };

  const handleOpenTxDrawer = (txId: string) => {
    const target = transactions.find((t) => t.id === txId);
    if (target && target.clientId !== activeClientId) {
      setActiveClientId(target.clientId);
      setSelectedAccountId("all");
    }
    setSelectedTxId(txId);
    setDrawerOpen(true);
  };

  const handleSelectClient = (clientId: string) => {
    setActiveClientId(clientId);
    setSelectedAccountId("all");
    setDrawerOpen(false);
    setSelectedTxId(null);
  };

  const handleUpdateTx = (txId: string, updater: (prev: BankTransaction) => BankTransaction) => {
    setTransactions((prev) => prev.map((t) => (t.id === txId ? updater(t) : t)));
  };

  // Non-destructive pull retry: keeps local edits intact and appends missing rows
  const handleRetryAccountPull = async (accountId: string) => {
    const targetClientId = activeClientId;
    await new Promise((r) => setTimeout(r, 950));
    const key = `${targetClientId}:${accountId}`;
    const targetAccount = (accountsByClient[targetClientId] ?? []).find((a) => a.id === accountId);
    const missingPool = MISSING_SYNC_ROWS[key] ?? [];
    const existingIds = new Set(transactionsRef.current.map((t) => t.id));
    const missing = missingPool.filter((r) => !existingIds.has(r.id));
    const recoveredCount = missing.length;
    const recoveredNames = missing
      .slice(0, 2)
      .map((m) => m.cleanMerchant)
      .join(", ");

    setTransactions((prev) => {
      const prevIds = new Set(prev.map((t) => t.id));
      const toAppend = missingPool.filter((r) => !prevIds.has(r.id));
      return [...toAppend, ...prev];
    });
    setAccountsByClient((prev) => ({
      ...prev,
      [targetClientId]: (prev[targetClientId] ?? []).map((acc) =>
        acc.id === accountId
          ? {
              ...acc,
              aqqruePulledCount: acc.qboForReviewCount,
              lastCheckedAt: "Just now",
              syncStatus: "synced",
              faultReason: undefined,
            }
          : acc,
      ),
    }));
    const totalCount = targetAccount?.qboForReviewCount ?? recoveredCount;
    appendLog(
      targetClientId,
      "aqqrue_sync",
      `${targetAccount?.name ?? accountId} Pull Recovered (${totalCount}/${totalCount} rows)`,
      `Appended ${recoveredCount} missing row(s)${recoveredNames ? ` (${recoveredNames}${recoveredCount > 2 ? "..." : ""})` : ""} while preserving all existing edits.`,
    );
    showToast({
      status: "success",
      title: `${targetAccount?.name ?? accountId} synced (${totalCount}/${totalCount})`,
      description: `Recovered ${recoveredCount} missing row(s). Your in-progress edits were kept.`,
    });
  };

  const handleSendClientQuestion = (txId: string, question: string) => {
    const target = transactions.find((t) => t.id === txId);
    handleUpdateTx(txId, (prev) => ({
      ...prev,
      readiness: "waiting_on_client",
      selectedForBulk: false,
      askedAgoLabel: "Sent just now",
      clientMessages: [
        ...(prev.clientMessages ?? []),
        {
          id: `msg-${Date.now()}`,
          sender: "accountant",
          senderName: "You (Accountant)",
          timestamp: "Just now",
          text: question,
        },
      ],
    }));
    if (target) {
      appendLog(
        target.clientId,
        "accountant",
        `Client Question Sent (${target.cleanMerchant})`,
        "Parked in Waiting on Client so other transactions stay unblocked.",
      );
      showToast({
        status: "info",
        title: `Asked ${target.cleanMerchant} question`,
        description: "Row moved to Waiting on Client so you can keep working.",
      });
    }
    setDrawerOpen(false);
  };

  const triggerSimulatedReply = (
    txId: string,
    replySender: string,
    replyText: string,
    suggestedCategory: string,
    updatedMemo: string,
  ) => {
    const target = transactions.find((t) => t.id === txId);
    if (!target) return;
    const client = CLIENT_PROFILES.find((c) => c.id === target.clientId);

    setTransactions((prev) =>
      prev.map((t) =>
        t.id === txId
          ? {
              ...t,
              readiness: "client_replied",
              proposedCategory: suggestedCategory,
              memo: updatedMemo,
              clientMessages: [
                ...(t.clientMessages ?? []),
                {
                  id: `msg-${Date.now()}`,
                  sender: "client",
                  senderName: replySender,
                  timestamp: "Just now",
                  text: replyText,
                },
              ],
            }
          : t,
      ),
    );

    appendLog(
      target.clientId,
      "accountant",
      `Client Replied (${client?.name ?? target.clientId})`,
      `${replySender}: "${replyText}" — promoted to P1 Ready to Resume.`,
    );

    showToast({
      status: "info",
      title: `${client?.name.split(" ")[0] ?? "Client"} replied on ${target.cleanMerchant}`,
      description: `"${replyText}"`,
      duration: 0,
      action: {
        label: target.clientId === activeClientId ? "Review Now →" : "Switch & Review →",
        onClick: () => handleOpenTxDrawer(txId),
      },
    });
  };

  const handleSimulateReply = (txId: string) => {
    const target = transactions.find((t) => t.id === txId);
    const client = CLIENT_PROFILES.find((c) => c.id === target?.clientId);
    const sender = client?.contactName ?? "Client";

    if (txId === "ks-venmo-410") {
      triggerSimulatedReply(
        "ks-venmo-410",
        sender,
        "That $410 Venmo was for temporary weekend catering labor.",
        "Professional Services",
        "Client confirmed: weekend catering labor",
      );
      return;
    }
    if (txId === "ns-wire-9912") {
      triggerSimulatedReply(
        "ns-wire-9912",
        sender,
        "Uploaded freight broker invoice #9912 — it was emergency carrier dispatch.",
        "Cost of Goods Sold",
        "Client confirmed: emergency freight dispatch (#9912)",
      );
      return;
    }
    if (txId === "hb-zelle-waiting") {
      triggerSimulatedReply(
        "hb-zelle-waiting",
        sender,
        "That $185 Zelle went to Precision Crown Lab for rush zirconia work.",
        "Professional Services",
        "Client confirmed: Precision Crown Lab",
      );
      return;
    }
    if (txId === "sm-customs-waiting") {
      triggerSimulatedReply(
        "sm-customs-waiting",
        sender,
        "Customs entry #780 belongs to Laredo Cold Shipment #902 (COGS).",
        "Cost of Goods Sold",
        "Client confirmed: Shipment #902 customs",
      );
      return;
    }
    if (txId === "sl-permit-waiting") {
      triggerSimulatedReply(
        "sl-permit-waiting",
        sender,
        "Yes, that $950 city permit is for the Fresno microgrid job (COGS).",
        "Cost of Goods Sold",
        "Client confirmed: Fresno microgrid permit",
      );
      return;
    }
    triggerSimulatedReply(
      txId,
      sender,
      "Office supplies — printer paper and shipping labels for the lab!",
      "Office Supplies",
      "Client confirmed: printer paper & labels",
    );
  };

  const handleProvidePayrollReport = (txId: string) => {
    const target = transactions.find((t) => t.id === txId);
    const total = Math.abs(target?.amount ?? 14500);
    const wages = Number((total * 0.7034).toFixed(2));
    const taxes = Number((total * 0.2138).toFixed(2));
    const benefits = Number((total - wages - taxes).toFixed(2));
    const fileName = target?.cleanMerchant.toLowerCase().includes("rippling")
      ? "rippling_payroll_dec_journal.csv"
      : target?.cleanMerchant.toLowerCase().includes("adp")
        ? "adp_master_control_dec.csv"
        : "gusto_payroll_dec_1_15.csv";

    handleUpdateTx(txId, (prev) => ({
      ...prev,
      reportAttached: true,
      reportFileName: fileName,
      readiness: "ready",
      userEdited: true,
      splitLines: [
        {
          id: `${txId}-wages`,
          category: "Payroll: Wages & Salaries",
          memo: "Gross employee wages",
          amount: wages,
        },
        {
          id: `${txId}-taxes`,
          category: "Payroll: Employer Taxes",
          memo: "FICA / FUTA / SUTA",
          amount: taxes,
        },
        {
          id: `${txId}-benefits`,
          category: "Payroll: Benefits & 401(k)",
          memo: "401(k) match & health",
          amount: benefits,
        },
      ],
    }));
    if (target) {
      appendLog(
        target.clientId,
        "aqqrue_sync",
        `Saved Task Ran: ${target.savedTask?.name ?? target.cleanMerchant}`,
        `Parsed ${fileName} into 3 balanced lines ($${wages.toLocaleString()} + $${taxes.toLocaleString()} + $${benefits.toLocaleString()} = $${total.toLocaleString()}).`,
      );
      showToast({
        status: "success",
        title: `${target.cleanMerchant} CSV parsed via Saved Task`,
        description: `3 split lines balanced ($${total.toLocaleString()}). Ready to approve & sync.`,
      });
    }
  };

  const syncRowsToQbo = (txIds: string[], isBatch = false) => {
    if (txIds.length === 0) return;
    if (isBatch) setBatchSyncState("loading");
    const targetClientId = activeClientId;
    const idSet = new Set(txIds);

    setTransactions((prev) =>
      prev.map((t) =>
        idSet.has(t.id) ? { ...t, readiness: "syncing_to_qbo", selectedForBulk: false } : t,
      ),
    );

    window.setTimeout(() => {
      const targetTxs = transactionsRef.current.filter((t) => idSet.has(t.id));
      const partialTxs = targetTxs.filter((t) => t.faultTriggerOnApprove === "partial_match_fail");
      const clearedTxs = targetTxs.filter((t) => t.faultTriggerOnApprove !== "partial_match_fail");
      const clearedCount = clearedTxs.length;
      const partialCount = partialTxs.length;
      const partialTx = partialTxs[0];

      setTransactions((prev) =>
        prev.map((t, idx) => {
          if (!idSet.has(t.id)) return t;

          if (t.faultTriggerOnApprove === "partial_match_fail") {
            return {
              ...t,
              readiness: "partial_qbo_match_pending",
              qboEntryId: "QBO-EXP-#8831",
              qboBankRowCleared: false,
              qboCheckStatus: "match_failed",
              qboSyncNote: "Expense #8831 created in QBO, bank-feed match failed.",
            };
          }

          return {
            ...t,
            readiness: "cleared_in_qbo",
            qboEntryId: `QBO-${t.proposedAction === "match" ? "MCH" : t.proposedAction === "split" ? "SPL" : "EXP"}-#${8820 + idx}`,
            qboBankRowCleared: true,
            qboCheckStatus: "verified",
            qboSyncNote:
              t.proposedAction === "match"
                ? "Matched to QBO Bill Payment & moved to Categorized."
                : "Created in QBO & moved bank row to Categorized.",
          };
        }),
      );

      if (isBatch) {
        setBatchSyncState(partialCount > 0 ? "error" : "success");
        window.setTimeout(() => setBatchSyncState("idle"), 1800);
      }

      if (partialCount > 0 && partialTx) {
        appendLog(
          targetClientId,
          "fault",
          `Partial QBO Result (${clearedCount} cleared, ${partialCount} match pending)`,
          `${clearedCount} rows moved to Categorized. ${partialTx.cleanMerchant} created Expense #8831, but bank-feed match failed.`,
        );
        showToast({
          status: "error",
          title: `${clearedCount} cleared · ${partialCount} QBO match pending`,
          description: `${partialTx.cleanMerchant} Expense #8831 was created, but its bank row didn't clear. Finish matching without recreating.`,
          duration: 0,
          action: {
            label: "Finish Match →",
            onClick: () => handleOpenTxDrawer(partialTx.id),
          },
        });
      } else {
        appendLog(
          targetClientId,
          "qbo_api",
          `Synced ${clearedCount} row(s) to QuickBooks`,
          `Confirmed ${clearedCount} row(s) moved from For Review → Categorized.`,
        );
        showToast({
          status: "success",
          title: `Cleared ${clearedCount} row(s) in QuickBooks`,
          description: 'Verified moved from QBO "For Review" → "Categorized".',
        });
        if (!isBatch) {
          setDrawerOpen(false);
        }
      }
    }, 850);
  };

  const handleFinishMatchingQbo = (txId: string) => {
    const target = transactions.find((t) => t.id === txId);
    handleUpdateTx(txId, (prev) => ({ ...prev, readiness: "syncing_to_qbo" }));
    window.setTimeout(() => {
      handleUpdateTx(txId, (prev) => ({
        ...prev,
        readiness: "cleared_in_qbo",
        qboBankRowCleared: true,
        qboCheckStatus: "verified",
        faultTriggerOnApprove: undefined,
        qboSyncNote: `Matched existing ${prev.qboEntryId} to bank row (no duplicate created).`,
      }));
      if (target) {
        appendLog(
          target.clientId,
          "qbo_api",
          `Recovery Match Completed (${target.qboEntryId})`,
          "Linked bank-feed row to existing entry without creating a duplicate.",
        );
      }
      showToast({
        status: "success",
        title: "Bank-feed match completed",
        description: `${target?.cleanMerchant ?? "Row"} linked to ${target?.qboEntryId ?? "entry"} and moved to Categorized.`,
      });
      setDrawerOpen(false);
    }, 650);
  };

  const handleRecheckQboStatus = (txId: string) => {
    const target = transactions.find((t) => t.id === txId);
    handleUpdateTx(txId, (prev) => ({ ...prev, readiness: "syncing_to_qbo" }));
    window.setTimeout(() => {
      handleUpdateTx(txId, (prev) => ({
        ...prev,
        readiness: "cleared_in_qbo",
        qboBankRowCleared: true,
        qboCheckStatus: "verified",
        qboSyncNote: `QBO re-check confirmed ${prev.qboEntryId} cleared to Categorized.`,
      }));
      if (target) {
        appendLog(
          target.clientId,
          "qbo_api",
          `QBO Clearance Verified (${target.qboEntryId})`,
          `Confirmed ${target.cleanMerchant} already moved to Categorized; avoided duplicate post.`,
        );
      }
      showToast({
        status: "success",
        title: "QBO clearance confirmed",
        description: `${target?.qboEntryId ?? "Entry"} is verified in QBO Categorized (no duplicate posted).`,
      });
      setDrawerOpen(false);
    }, 650);
  };

  const handleUndoSync = (txId: string) => {
    const target = transactions.find((t) => t.id === txId);
    handleUpdateTx(txId, (prev) => ({ ...prev, readiness: "undoing_qbo" }));
    window.setTimeout(() => {
      handleUpdateTx(txId, (prev) => ({
        ...prev,
        readiness: "ready",
        qboBankRowCleared: false,
        qboEntryId: undefined,
        qboSyncNote: undefined,
      }));
      if (target) {
        appendLog(
          target.clientId,
          "qbo_api",
          `Confirmed QBO Undo (${target.cleanMerchant})`,
          "QBO confirmed bank row unmatched and ledger entry voided.",
        );
      }
      showToast({
        status: "info",
        title: "Undo confirmed by QuickBooks",
        description: "Bank row unmatched and entry voided in QBO. Returned to Ready.",
      });
    }, 850);
  };

  const handleResetDemo = () => {
    setAccountsByClient(INITIAL_ACCOUNTS);
    setTransactions(INITIAL_TRANSACTIONS);
    setLogs(INITIAL_SYNC_LOGS);
    setActiveClientId("acme");
    setSelectedAccountId("all");
    setSelectedTxId(null);
    setDrawerOpen(false);
    setDemoMenuOpen(false);
    showToast({
      status: "info",
      title: "Demo reset",
      description: "Restored initial QuickBooks & client scenarios.",
    });
  };

  return (
    <TooltipProvider delay={160} skipDelay={300}>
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
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            {/* Left: Brand + Scoped Client Switcher (No "All Clients" filter on Kanban) */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2.5">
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
                  <p className="text-[11px] text-muted-foreground">{activeClient.modeLabel}</p>
                </div>
              </div>

              <div className="hidden h-6 w-px bg-border sm:block" />

              {/* Searchable Priority-Grouped Client Switcher (scales to 10-50+ clients) */}
              <button
                type="button"
                aria-label="Switch client"
                onClick={() => setClientPaletteOpen(true)}
                className="inline-flex h-8 press items-center gap-2 rounded-lg border border-border bg-card/70 px-2.5 text-xs font-semibold text-foreground transition-colors hover:border-border-strong hover:bg-card"
              >
                <Building2 className="size-3.5 text-muted-foreground" />
                <span className="max-w-[180px] truncate">{activeClient.name}</span>
                {clientStatusMeta[activeClientId]?.hasSyncFault && (
                  <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 tabular-nums dark:text-amber-300">
                    {clientStatusMeta[activeClientId].pulled}/{clientStatusMeta[activeClientId].qbo}
                  </span>
                )}
                <kbd className="hidden rounded border border-border bg-background px-1 py-0.5 font-sans text-[10px] font-medium text-muted-foreground sm:inline-block">
                  ⌘K
                </kbd>
                <ChevronsUpDown className="size-3.5 text-muted-foreground" />
              </button>
            </div>

            {/* Center: Kanban vs Table Dual-Mode Tabs */}
            <Tabs
              value={viewMode}
              onValueChange={(v) => setViewMode(v as ViewMode)}
              variant="segment"
            >
              <TabsList>
                <TabsTrigger value="kanban" icon={<Kanban className="size-3.5" />}>
                  Exception Kanban
                </TabsTrigger>
                <TabsTrigger value="table" icon={<Table2 className="size-3.5" />}>
                  Feed Table ({accountFilteredTxs.length})
                </TabsTrigger>
              </TabsList>
            </Tabs>

            {/* Right: Sync Gaps Pill + Client Reply Pill + Demo Simulator + QBO Sync Log */}
            <div className="relative flex flex-wrap items-center gap-2">
              {syncFaultClientIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const curIdx = syncFaultClientIds.indexOf(activeClientId);
                    const nextClientId =
                      syncFaultClientIds[(curIdx + 1) % syncFaultClientIds.length];
                    handleSelectClient(nextClientId);
                  }}
                  className="inline-flex h-8 press items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                >
                  <AlertTriangle className="size-3.5" />
                  Sync Faults: {syncFaultClientIds.length}
                </button>
              )}

              {totalUnreadReplies > 0 && firstUnreadReplyTx && (
                <button
                  type="button"
                  onClick={() => handleOpenTxDrawer(firstUnreadReplyTx.id)}
                  className="inline-flex h-8 press items-center gap-1.5 rounded-full bg-sky-600 px-3 text-xs font-semibold text-white shadow-xs hover:bg-sky-700"
                >
                  <MessageSquare className="size-3.5" />
                  Client Replies: {totalUnreadReplies}
                </button>
              )}

              {/* <Button
                variant="outline"
                size="sm"
                onClick={() => setDemoMenuOpen((v) => !v)}
                className={cn("h-8 rounded-lg", demoMenuOpen && "border-primary bg-primary/[0.06]")}
              >
                <Sparkles className="size-3.5 text-primary" />
                Demo Controls
              </Button> */}

              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSyncLogOpen(true)}
                className="h-8 rounded-lg"
              >
                <Database className="size-3.5" />
                QBO Sync Log
              </Button>

              {/* Compact Demo Simulator Popover (keeps Kanban uncluttered) */}
              {demoMenuOpen && (
                <div className="absolute top-10 right-0 z-40 w-80 rounded-xl border border-border bg-background p-3 shadow-xl">
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <span className="text-xs font-semibold text-foreground">
                      Demo Controls (Mock External Events)
                    </span>
                    <button
                      type="button"
                      onClick={handleResetDemo}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                    >
                      <RotateCcw className="size-3" />
                      Reset
                    </button>
                  </div>
                  <div className="mt-2.5 flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        handleSimulateReply("tx-amazon-86");
                        setDemoMenuOpen(false);
                      }}
                      className="rounded-lg border border-border bg-card/60 px-3 py-2 text-left text-xs transition-colors hover:bg-card"
                    >
                      <p className="font-semibold text-foreground">
                        Maya (Acme) replies to $86 Amazon
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Confirms Office Supplies &amp; promotes to P1
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        handleSimulateReply("ks-venmo-410");
                        setDemoMenuOpen(false);
                      }}
                      className="rounded-lg border border-border bg-card/60 px-3 py-2 text-left text-xs transition-colors hover:bg-card"
                    >
                      <p className="font-semibold text-foreground">
                        Priya (Kestrel) replies to $410 Venmo
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Fires cross-client toast while you stay on {activeClient.name.split(" ")[0]}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        handleProvidePayrollReport("tx-gusto-14500");
                        setDemoMenuOpen(false);
                      }}
                      className="rounded-lg border border-border bg-card/60 px-3 py-2 text-left text-xs transition-colors hover:bg-card"
                    >
                      <p className="font-semibold text-foreground">
                        Acme HR uploads Gusto Payroll CSV
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Unblocks $14,500 split using Saved Firm Task
                      </p>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main
          className={cn(
            "mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 py-4 sm:px-6",
            viewMode === "table" && "min-h-0 flex-1",
          )}
        >
          <div className="shrink-0">
            <AccountStrip
              key={activeClientId}
              accounts={clientAccounts}
              selectedAccountId={selectedAccountId}
              onSelectAccount={setSelectedAccountId}
              onRetryAccountPull={handleRetryAccountPull}
            />
          </div>

          {viewMode === "kanban" ? (
            <KanbanBoard
              clientName={activeClient.name}
              accounts={clientAccounts}
              selectedAccountId={selectedAccountId}
              transactions={accountFilteredTxs}
              selectedTxId={selectedTxId}
              batchSyncState={batchSyncState}
              onOpenTxDrawer={handleOpenTxDrawer}
              onRetryAccountPull={handleRetryAccountPull}
              onApproveBatch={(ids) => syncRowsToQbo(ids, true)}
              onApproveSingle={(id) => syncRowsToQbo([id], false)}
              onFinishMatchingQbo={handleFinishMatchingQbo}
              onRecheckQboStatus={handleRecheckQboStatus}
              onSimulateReply={handleSimulateReply}
              onUndoSync={handleUndoSync}
              onSwitchToTable={() => setViewMode("table")}
            />
          ) : (
            <FeedTable
              accounts={clientAccounts}
              selectedAccountId={selectedAccountId}
              transactions={accountFilteredTxs}
              selectedTxId={selectedTxId}
              batchSyncState={batchSyncState}
              onOpenTxDrawer={handleOpenTxDrawer}
              onRetryAccountPull={handleRetryAccountPull}
              onToggleBulk={(txId) =>
                handleUpdateTx(txId, (prev) => ({
                  ...prev,
                  selectedForBulk: !prev.selectedForBulk,
                }))
              }
              onToggleSelectAllReady={(checked) =>
                setTransactions((prev) =>
                  prev.map((t) =>
                    t.clientId === activeClientId &&
                    (selectedAccountId === "all" || t.accountId === selectedAccountId) &&
                    t.readiness === "ready"
                      ? { ...t, selectedForBulk: checked }
                      : t,
                  ),
                )
              }
              onApproveBatch={(ids) => syncRowsToQbo(ids, true)}
            />
          )}
        </main>

        {/* Slide-Over Inspector Drawer (shared by Kanban & Table) */}
        <InspectorDrawer
          tx={selectedTx}
          account={
            selectedTx
              ? (accountsByClient[selectedTx.clientId] ?? []).find(
                  (a) => a.id === selectedTx.accountId,
                )
              : undefined
          }
          clientContactName={
            CLIENT_PROFILES.find((c) => c.id === selectedTx?.clientId)?.contactName ??
            activeClient.contactName
          }
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
          onUpdateTx={handleUpdateTx}
          onSendClientQuestion={handleSendClientQuestion}
          onSimulateClientReply={handleSimulateReply}
          onProvidePayrollReport={handleProvidePayrollReport}
          onApproveSingle={(id) => syncRowsToQbo([id], false)}
          onFinishMatchingQbo={handleFinishMatchingQbo}
          onRecheckQboStatus={handleRecheckQboStatus}
          onUndoSync={handleUndoSync}
        />

        {/* Optional QBO Sync Log & Mirror Drawer */}
        <SyncLogDrawer
          open={syncLogOpen}
          onOpenChange={setSyncLogOpen}
          clientName={activeClient.name}
          accounts={clientAccounts}
          transactions={clientTxs}
          logs={logs.filter((l) => l.clientId === activeClientId)}
        />

        {/* Priority-Grouped Searchable Client Palette (Cmd+K) */}
        <CommandPalette
          items={clientCommandItems}
          open={clientPaletteOpen}
          onOpenChange={setClientPaletteOpen}
          shortcut="k"
          recent="aqqrue-client-switcher"
          placeholder="Search 12 clients by name, sync fault, match, check, or reply..."
          emptyMessage="No clients match that search."
        />

        {/* Morphing Toast Island */}
        <AnimatedToastStack
          toasts={toasts}
          onDismiss={dismissToast}
          onPause={pause}
          onResume={resume}
          position="bottom-right"
          placement="fixed"
          maxVisible={4}
        />
      </div>
    </TooltipProvider>
  );
}
