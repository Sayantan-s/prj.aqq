"use client";

import {
  AlertTriangle,
  GitMerge,
  Link2,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Split,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useState } from "react";
import { AnimatedBadge } from "@/components/motion/animated-badge";
import { Button } from "@/components/motion/button/base";
import { StatefulButton, type ButtonState } from "@/components/motion/button/stateful";
import { Checkbox } from "@/components/motion/checkbox";
import { Drawer } from "@/components/motion/drawer";
import { Input } from "@/components/motion/input";
import { NumberTicker } from "@/components/motion/number-ticker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/motion/select";
import type { Account, SplitLine } from "@/lib/api";
import { parseContact } from "@/components/messenger/conversation";
import { CATEGORIES } from "@/lib/bank-feed/constants";
import { cn } from "@/lib/utils";
import { formatMoney, formatSignedMoney } from "./format";
import { RelativeTime } from "./relative-time";
import { InspectorSkeleton } from "./skeletons";
import type { EditRow, FeedRow } from "./types";
import { type UndoActions, UndoPanel } from "./UndoPanel";

interface InspectorDrawerProps {
  tx: FeedRow | null;
  account?: Account;
  clientContactName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: EditRow;
  onAskClient: (txId: string) => void;
  onProvidePayrollReport: (txId: string) => void;
  onApproveSingle: (txId: string) => void;
  onFinishMatchingQbo: (txId: string) => void;
  onRecheckQboStatus: (txId: string) => void;
  undoActions: UndoActions;
}

export function InspectorDrawer(props: InspectorDrawerProps) {
  const { tx, open, onOpenChange } = props;

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      side="right"
      ariaLabel={tx ? `Inspect ${tx.cleanMerchant}` : "Transaction inspector"}
      className="w-full max-w-[560px] overflow-hidden p-0"
    >
      {tx ? (
        <InspectorDrawerBody key={tx.id} {...props} tx={tx} />
      ) : (
        <>
          <InspectorSkeleton />
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close inspector"
            className="absolute top-[26px] right-6 flex size-8 press items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </>
      )}
    </Drawer>
  );
}

function InspectorDrawerBody({
  tx,
  account,
  clientContactName,
  onOpenChange,
  onEdit,
  onAskClient,
  onProvidePayrollReport,
  onApproveSingle,
  onFinishMatchingQbo,
  onRecheckQboStatus,
  undoActions,
}: Omit<InspectorDrawerProps, "tx" | "open"> & { tx: FeedRow }) {
  const [showMoreFields, setShowMoreFields] = useState(false);
  const [matchSearch, setMatchSearch] = useState("");
  const [openSplitSelectId, setOpenSplitSelectId] = useState<string | null>(null);

  const targetAbsAmount = Math.abs(tx.amount);
  const { splitLines } = tx;
  const splitSum = splitLines.reduce((sum, l) => sum + Number(l.amount || 0), 0);
  const splitDiff = Number((targetAbsAmount - splitSum).toFixed(2));
  const isSplitBalanced =
    tx.proposedAction !== "split" || (splitLines.length > 0 && Math.abs(splitDiff) < 0.01);

  const needsReport = tx.savedTask !== null && !tx.reportAttached;

  const canApproveNow =
    (tx.readiness === "ready" || tx.readiness === "client_replied") &&
    tx.vendorName.trim() !== "" &&
    isSplitBalanced &&
    !(tx.proposedAction === "split" && needsReport) &&
    !(tx.proposedAction === "match" && !tx.selectedMatchId);

  const approveButtonState: ButtonState =
    tx.readiness === "syncing_to_qbo"
      ? "loading"
      : tx.readiness === "cleared_in_qbo"
        ? "success"
        : "idle";

  const hasMatchCandidates = tx.matchCandidates.length > 0;
  const latestClientReply = [...tx.clientMessages].reverse().find((m) => m.sender === "client");
  const latestQuestion = [...tx.clientMessages].reverse().find((m) => m.sender === "accountant");

  const contact = parseContact(clientContactName);

  const saveSplitLines = (lines: SplitLine[], when?: "now" | "after-typing") =>
    onEdit(tx.id, { splitLines: lines }, when);

  const handleSplitLineChange = (
    lineId: string,
    patch: Partial<SplitLine>,
    when?: "now" | "after-typing",
  ) =>
    saveSplitLines(
      splitLines.map((l) => (l.id === lineId ? { ...l, ...patch } : l)),
      when,
    );

  const handleAssignRemainingToLast = () => {
    const last = splitLines.at(-1);
    if (!last) return;
    const amount = Math.max(0, Number((last.amount + splitDiff).toFixed(2)));
    handleSplitLineChange(last.id, { amount });
  };

  const handleAddSplitLine = () =>
    saveSplitLines([
      ...splitLines,
      {
        id: crypto.randomUUID(),
        category: "Office Supplies",
        memo: "",
        amount: Math.max(0, splitDiff),
      },
    ]);

  const handleRemoveSplitLine = (lineId: string) =>
    saveSplitLines(splitLines.filter((l) => l.id !== lineId));

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Drawer Header */}
      <div className="flex items-start justify-between gap-3 border-b border-border bg-card/60 px-6 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              {tx.cleanMerchant}
            </h2>
            {account && (
              <span className="rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                {account.name} {account.mask}
              </span>
            )}
            {tx.userEdited && (
              <AnimatedBadge status="success" size="sm">
                Local Edit Safe
              </AnimatedBadge>
            )}
          </div>
          <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
            {tx.date} · {tx.bankDescription}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <div className="text-right">
            <div className="text-lg font-bold text-foreground tabular-nums">
              {formatSignedMoney(tx.amount)}
            </div>
            <span className="text-[10px] text-muted-foreground">
              {tx.aiConfidence}% AI confidence
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close inspector"
            className="flex size-8 press items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div
        className="flex-1 space-y-4 overflow-y-auto px-6 py-5"
        data-drawer-no-drag
        // What is being posted must not change underneath it.
        inert={tx.readiness === "syncing_to_qbo"}
      >
        {/* AI Reasoning Callout */}
        <div className="rounded-xl border border-border bg-card/60 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-foreground">
              <Sparkles className="size-3.5 text-primary" />
              Why Aqqrue proposed this
            </span>
            <span className="text-[11px] font-medium text-muted-foreground">
              {tx.aiConfidence}% AI confidence
            </span>
          </div>
          <p className="mt-1.5 min-h-[2lh] text-xs leading-relaxed text-muted-foreground">
            {tx.aiExplanation}
          </p>
        </div>

        {/* 3-BLOCK ZERO-FRICTION RESUME WHEN CLIENT REPLIED */}
        {latestClientReply && (
          <div className="space-y-2.5 rounded-xl border border-sky-300 bg-sky-50/50 p-4 dark:border-sky-900 dark:bg-sky-950/20">
            <div className="flex items-center justify-between">
              <AnimatedBadge status="info" size="sm">
                Client Replied · Zero-Friction Resume
              </AnimatedBadge>
              <span className="text-[11px] font-medium text-sky-700 dark:text-sky-300">
                <RelativeTime value={latestClientReply.timestamp} />
              </span>
            </div>

            {latestQuestion && (
              <p className="text-[11px] text-muted-foreground">
                <strong className="text-foreground">You asked:</strong> &ldquo;
                {latestQuestion.text}&rdquo;
              </p>
            )}

            <div className="rounded-lg border border-sky-200 bg-background p-2.5 text-xs dark:border-sky-900">
              <span className="text-[10px] font-semibold text-sky-700 uppercase dark:text-sky-400">
                {latestClientReply.senderName}
              </span>
              <p className="mt-0.5 font-medium text-foreground">
                &ldquo;{latestClientReply.text}&rdquo;
              </p>
            </div>

            {tx.priorNote && (
              <p className="rounded-md bg-background/80 px-2.5 py-1.5 text-[11px] text-muted-foreground">
                <strong className="text-foreground">Prior note preserved:</strong> {tx.priorNote}
              </p>
            )}
          </div>
        )}

        {/* PARTIAL QBO RECOVERY STATE */}
        {tx.readiness === "partial_qbo_match_pending" && (
          <div className="space-y-3 rounded-xl border border-amber-400 bg-amber-50/70 p-4 dark:bg-amber-950/20">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" />
              <div>
                <p className="text-xs font-semibold text-amber-950 dark:text-amber-200">
                  {tx.qboCheckStatus === "unconfirmed_timeout"
                    ? `Approve & Check Unconfirmed: ${tx.qboEntryId} Clearance Timed Out`
                    : `Partial QBO Sync Fault: ${tx.qboEntryId} Created, Bank Row Unmatched`}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-amber-900 dark:text-amber-300">
                  {tx.qboCheckStatus === "unconfirmed_timeout"
                    ? `Aqqrue sent ${tx.qboEntryId} to QuickBooks, but the QBO verification check timed out before confirming "Categorized". Re-check QBO before re-posting to avoid duplicates.`
                    : `Step 1 (Public API) created ${tx.qboEntryId} in QuickBooks, but Step 2 (clearing the bank-feed row) failed. Do not re-approve from scratch or QBO will double-count ${formatSignedMoney(tx.amount)}.`}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {tx.qboCheckStatus === "unconfirmed_timeout" ? (
                <Button
                  onClick={() => onRecheckQboStatus(tx.id)}
                  className="w-full rounded-lg bg-amber-700 text-white hover:bg-amber-800"
                >
                  <RefreshCw className="size-3.5" />
                  Re-check QBO Clearance Status
                </Button>
              ) : (
                <Button
                  onClick={() => onFinishMatchingQbo(tx.id)}
                  className="w-full rounded-lg bg-amber-700 text-white hover:bg-amber-800"
                >
                  <Link2 className="size-3.5" />
                  Finish Matching in QBO (Do Not Re-create Entry)
                </Button>
              )}
            </div>
          </div>
        )}

        {(tx.readiness === "cleared_in_qbo" || tx.readiness === "undoing_qbo") && (
          <UndoPanel tx={tx} actions={undoActions} />
        )}

        {/* ACTIVE EDITORS */}
        {tx.readiness !== "cleared_in_qbo" &&
          tx.readiness !== "undoing_qbo" &&
          tx.readiness !== "partial_qbo_match_pending" && (
            <>
              <div>
                <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  QBO Action
                </span>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "categorize", label: "Create Expense", Icon: Sparkles },
                      { id: "match", label: "Match QBO", Icon: GitMerge },
                      { id: "split", label: "Split / Task", Icon: Split },
                    ] as const
                  ).map(({ id, label, Icon }) => {
                    const active = tx.proposedAction === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onEdit(tx.id, { proposedAction: id })}
                        className={cn(
                          "flex press items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors duration-150",
                          active
                            ? "border-primary bg-primary/[0.08] text-foreground"
                            : "border-border bg-background text-muted-foreground hover:bg-card hover:text-foreground",
                        )}
                      >
                        <Icon className={cn("size-3.5", active && "text-primary")} />
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {hasMatchCandidates && tx.proposedAction === "categorize" && (
                <div className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50/70 p-3 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <div>
                    <p className="font-semibold">Double-Count Risk</p>
                    <p className="mt-0.5 text-[11px]">
                      Bill Payment #104 ({formatSignedMoney(tx.amount)}) already exists in
                      QuickBooks. Creating a new Expense will record -$4,800 instead of -$2,400.
                    </p>
                  </div>
                </div>
              )}

              {/* 1. SIMPLE EXPENSE EDITOR */}
              {tx.proposedAction === "categorize" && (
                <div className="space-y-3 rounded-xl border border-border bg-card/40 p-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <span className="block text-[11px] font-medium text-muted-foreground">
                        QBO Category / Account
                      </span>
                      <Select
                        value={tx.proposedCategory}
                        onValueChange={(value) => {
                          const category = CATEGORIES.find((c) => c === value);
                          if (category) onEdit(tx.id, { proposedCategory: category });
                        }}
                        className="mt-1"
                      >
                        <SelectTrigger className="h-9 rounded-lg px-2.5 text-xs font-medium">
                          <SelectValue placeholder="Choose category" />
                        </SelectTrigger>
                        <SelectContent>
                          <div className="max-h-56 overflow-y-auto">
                            {CATEGORIES.map((cat) => (
                              <SelectItem key={cat} value={cat} className="text-xs">
                                {cat}
                              </SelectItem>
                            ))}
                          </div>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Input
                        id="qbo-vendor"
                        label="Vendor / Payee"
                        type="text"
                        value={tx.vendorName}
                        maxLength={200}
                        onChange={(value) => onEdit(tx.id, { vendorName: value }, "after-typing")}
                        classNames={{
                          root: "gap-1",
                          label: "px-0 text-[11px] font-medium text-muted-foreground",
                          field: "h-9 rounded-lg bg-background",
                          input: "px-2.5 text-xs font-medium",
                        }}
                      />
                    </div>
                  </div>

                  <Input
                    id="qbo-memo"
                    label="Memo / Description"
                    type="text"
                    value={tx.memo}
                    maxLength={500}
                    onChange={(value) => onEdit(tx.id, { memo: value }, "after-typing")}
                    classNames={{
                      root: "gap-1",
                      label: "px-0 text-[11px] font-medium text-muted-foreground",
                      field: "h-9 rounded-lg bg-background",
                      input: "px-2.5 text-xs",
                    }}
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                    <Checkbox
                      checked={Boolean(tx.rememberRule)}
                      onCheckedChange={(checked) => onEdit(tx.id, { rememberRule: checked })}
                      label={`Remember for future ${tx.cleanMerchant} charges`}
                      className="gap-2 text-[11px] text-muted-foreground"
                    />
                    <button
                      type="button"
                      onClick={() => setShowMoreFields((v) => !v)}
                      className="font-medium text-primary hover:underline"
                    >
                      {showMoreFields ? "Hide Class / Receipt" : "Class & Receipt"}
                    </button>
                  </div>

                  {showMoreFields && (
                    <div className="grid grid-cols-2 gap-2 border-t border-border pt-2.5 text-[11px] text-muted-foreground">
                      <div className="rounded-lg border border-border bg-background px-2.5 py-1.5">
                        Class: <strong className="text-foreground">R&amp;D Operations</strong>
                      </div>
                      <div className="rounded-lg border border-border bg-background px-2.5 py-1.5">
                        Receipt: <strong className="text-foreground">Auto-matched PDF</strong>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 2. EXISTING MATCH PICKER */}
              {tx.proposedAction === "match" && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">
                      Existing Open Entries in QuickBooks
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      Select 1 to link without duplicate
                    </span>
                  </div>

                  {tx.matchCandidates.map((cand) => {
                    const picked = tx.selectedMatchId === cand.id;
                    return (
                      <button
                        key={cand.id}
                        type="button"
                        onClick={() => onEdit(tx.id, { selectedMatchId: cand.id })}
                        className={cn(
                          "flex w-full flex-col gap-1.5 rounded-xl border p-3 text-left transition-colors duration-150",
                          picked
                            ? "border-primary bg-primary/[0.06] ring-1 ring-primary/30"
                            : "border-border bg-background hover:bg-card/70",
                        )}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-foreground">
                            {picked ? "● " : "○ "}
                            {cand.qboRef} · {cand.vendor}
                          </span>
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-foreground">
                            {cand.matchScore}% match
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {cand.date} · ${formatMoney(cand.amount)} · &ldquo;{cand.memo}&rdquo;
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {cand.reasons.join(" · ")}
                        </p>
                      </button>
                    );
                  })}

                  <Input
                    type="text"
                    value={matchSearch}
                    onChange={setMatchSearch}
                    placeholder="Search QBO for another Bill Payment or Transfer..."
                    aria-label="Search QuickBooks entries"
                    leftIcon={<Search className="size-3.5" />}
                    classNames={{
                      field: "h-8 rounded-lg bg-background",
                      input: "pl-8 text-xs",
                      leftIcon: "left-2.5",
                    }}
                  />
                </div>
              )}

              {/* 3. PAYROLL SPLIT + SAVED TASK + LIVE MATH BAR */}
              {tx.proposedAction === "split" && (
                <div className="space-y-3">
                  {tx.savedTask && (
                    <div className="rounded-xl border border-border bg-card/70 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground">
                          Saved Task: &ldquo;{tx.savedTask.name}&rdquo;
                        </span>
                        <AnimatedBadge status="info" size="sm">
                          Firm Playbook
                        </AnimatedBadge>
                      </div>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {tx.savedTask.triggerDescription}
                      </p>
                      <ul className="mt-2 space-y-1 text-[11px] text-muted-foreground">
                        {tx.savedTask.instructions.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {needsReport ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50/70 p-4 dark:border-rose-900 dark:bg-rose-950/20">
                      <div>
                        <p className="text-xs font-semibold text-rose-900 dark:text-rose-200">
                          Blocked: Missing {tx.savedTask?.requiredDocument ?? "Payroll Report"}
                        </p>
                        <p className="mt-0.5 text-[11px] text-rose-800 dark:text-rose-300">
                          Aqqrue is {tx.aiConfidence}% sure this is Payroll, but ratios vary each
                          payday. Provide the report to populate split lines.
                        </p>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => onProvidePayrollReport(tx.id)}
                        className="rounded-lg bg-rose-700 text-white hover:bg-rose-800"
                      >
                        <Upload className="size-3.5" />
                        Mock Upload Payroll CSV
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2.5 rounded-xl border border-border bg-card/40 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground">
                          Split Breakdown ({tx.reportFileName ?? "Manual"})
                        </span>
                        <div className="flex items-center gap-1.5">
                          {tx.savedTask && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => onProvidePayrollReport(tx.id)}
                              className="h-7 rounded-lg px-2 text-[11px]"
                            >
                              Replace CSV
                            </Button>
                          )}
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={handleAddSplitLine}
                            className="h-7 rounded-lg px-2 text-[11px]"
                          >
                            <Plus className="size-3" />
                            Add Line
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {splitLines.map((line) => (
                          <div
                            key={line.id}
                            className={cn(
                              "relative grid grid-cols-12 items-center gap-1.5 rounded-lg border border-border bg-background p-2",
                              openSplitSelectId === line.id && "z-30",
                            )}
                          >
                            <Select
                              value={line.category}
                              open={openSplitSelectId === line.id}
                              onOpenChange={(isOpen) =>
                                setOpenSplitSelectId(isOpen ? line.id : null)
                              }
                              onValueChange={(value) => {
                                const category = CATEGORIES.find((c) => c === value);
                                if (category) handleSplitLineChange(line.id, { category });
                              }}
                              className="col-span-5"
                            >
                              <SelectTrigger className="h-7 rounded-md bg-card/50 px-2 text-[11px]">
                                <SelectValue placeholder="Category" />
                              </SelectTrigger>
                              <SelectContent>
                                <div className="max-h-52 overflow-y-auto">
                                  {CATEGORIES.map((cat) => (
                                    <SelectItem key={cat} value={cat} className="text-[11px]">
                                      {cat}
                                    </SelectItem>
                                  ))}
                                </div>
                              </SelectContent>
                            </Select>
                            <Input
                              type="text"
                              aria-label="Split line memo"
                              value={line.memo}
                              placeholder="Memo"
                              maxLength={500}
                              onChange={(value) =>
                                handleSplitLineChange(line.id, { memo: value }, "after-typing")
                              }
                              classNames={{
                                root: "col-span-3",
                                field: "h-7 rounded-md bg-card/50",
                                input: "px-1.5 text-[11px]",
                              }}
                            />
                            <AmountInput
                              value={line.amount}
                              onChange={(amount) =>
                                handleSplitLineChange(line.id, { amount }, "after-typing")
                              }
                              classNames={{
                                root: "col-span-3",
                                field: "h-7 rounded-md bg-card/50",
                                input: "px-1.5 text-right text-[11px] font-semibold tabular-nums",
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveSplitLine(line.id)}
                              disabled={splitLines.length <= 1}
                              aria-label="Remove split line"
                              className="col-span-1 flex justify-center text-muted-foreground hover:text-destructive disabled:opacity-30"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>

                      {/* Pinned Live Math Balance Bar */}
                      <div
                        className={cn(
                          "flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-semibold",
                          isSplitBalanced
                            ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                            : "bg-rose-500/15 text-rose-800 dark:text-rose-300",
                        )}
                      >
                        <span className="tabular-nums">
                          Total:{" "}
                          <NumberTicker value={splitSum} decimals={2} prefix="$" duration={0.35} />{" "}
                          / ${formatMoney(targetAbsAmount)}
                        </span>
                        {isSplitBalanced ? (
                          <span>✓ Balanced ($0.00 diff)</span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span>
                              {splitDiff > 0 ? "Remaining" : "Over"}: ${formatMoney(splitDiff)}
                            </span>
                            <button
                              type="button"
                              onClick={handleAssignRemainingToLast}
                              className="rounded bg-rose-700 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-rose-800"
                            >
                              Fix Last Line
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-border px-3.5 py-2.5">
                <span className="text-xs text-muted-foreground">
                  {tx.readiness === "waiting_on_client" && tx.askedAt ? (
                    <>
                      Asked {contact.greeting} <RelativeTime value={tx.askedAt} />. You can keep
                      working meanwhile.
                    </>
                  ) : (
                    `Need clarification from ${contact.greeting}?`
                  )}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onAskClient(tx.id)}
                  className="h-7 shrink-0 rounded-lg px-2.5 text-[11px]"
                >
                  <MessageSquare className="size-3" />
                  {tx.clientMessages.length > 0 ? "Open Chat" : "Ask Client"}
                </Button>
              </div>
            </>
          )}
      </div>

      {/* Sticky Footer: Pre-Approval QBO Preview */}
      {tx.readiness !== "cleared_in_qbo" &&
        tx.readiness !== "undoing_qbo" &&
        tx.readiness !== "partial_qbo_match_pending" && (
          <div className="border-t border-border bg-card/80 px-6 py-4">
            <div className="flex items-start gap-2 text-xs">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-foreground">
                  Before You Approve — What Will Happen in QuickBooks:
                </p>
                <p className="mt-0.5 min-h-[2lh] text-[11px] leading-relaxed text-muted-foreground">
                  {tx.proposedAction === "match"
                    ? `Links this bank row to ${
                        tx.matchCandidates.find((c) => c.id === tx.selectedMatchId)?.qboRef ??
                        "selected QBO entry"
                      } (no duplicate created) & moves row to Categorized.`
                    : tx.proposedAction === "split"
                      ? `Posts 1 balanced split (${splitLines.length} lines · $${formatMoney(splitSum)}) to QBO & clears bank row.`
                      : `Creates 1 Expense under "${tx.proposedCategory}" ($${formatMoney(
                          tx.amount,
                        )}) & moves row from For Review → Categorized.`}
                </p>
              </div>
            </div>

            <div className="mt-3 flex justify-end">
              <StatefulButton
                state={approveButtonState}
                disabled={!canApproveNow && approveButtonState === "idle"}
                loadingText="Posting to QBO"
                successText="Cleared in QBO"
                onClick={() => onApproveSingle(tx.id)}
                className="w-full rounded-lg sm:w-auto"
              >
                Approve &amp; Sync to QuickBooks
              </StatefulButton>
            </div>
          </div>
        )}
    </div>
  );
}

/** Keeps what was typed, such as "12." or nothing, while reporting a valid amount. */
function AmountInput({
  value,
  onChange,
  classNames,
}: {
  value: number;
  onChange: (amount: number) => void;
  classNames: React.ComponentProps<typeof Input>["classNames"];
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const parse = (text: string) => Math.max(0, Math.round((parseFloat(text) || 0) * 100) / 100);
  // Show the real amount again once something else, such as "Fix Last Line", changes it.
  const shown = typed !== null && parse(typed) === value ? typed : String(value);

  return (
    <Input
      type="number"
      step="0.01"
      min="0"
      aria-label="Split line amount"
      value={shown}
      onChange={(text) => {
        setTyped(text);
        onChange(parse(text));
      }}
      classNames={classNames}
    />
  );
}
