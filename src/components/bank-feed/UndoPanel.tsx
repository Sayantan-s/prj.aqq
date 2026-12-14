"use client";

import { CheckCircle2, FilePenLine, Lock, Undo2 } from "lucide-react";
import { useState } from "react";
import { AnimatedBadge } from "@/components/motion/animated-badge";
import { Button } from "@/components/motion/button/base";
import { StatefulButton } from "@/components/motion/button/stateful";
import { Input } from "@/components/motion/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/motion/select";
import type { CorrectionRequest, Transaction } from "@/lib/api";
import {
  ActionType,
  CorrectionStatus,
  InFlightStatus,
  UndoBlockReason,
  CATEGORIES,
} from "@/lib/bank-feed/enums";
import { formatMoney } from "@/lib/bank-feed/money";
import { HoldButton } from "@/components/shared/HoldButton";
import { RelativeTime } from "@/components/shared/RelativeTime";
import type { FeedRow } from "@/lib/bank-feed/feed-row";

/** Each resolves once QuickBooks has answered, or to null if the request failed. */
export interface UndoActions {
  undo: (transactionId: string, overwriteSyncToken?: string) => Promise<unknown>;
  acceptQboVersion: (transactionId: string, syncToken: string) => Promise<unknown>;
  saveCorrection: (
    transactionId: string,
    correction: CorrectionRequest,
  ) => Promise<Transaction | null>;
  discardCorrection: (transactionId: string) => Promise<unknown>;
  approveCorrection: (transactionId: string) => Promise<unknown>;
}

type UndoBlock = NonNullable<Transaction["undoBlock"]>;
type EditedBlock = Extract<UndoBlock, { reason: "edited_in_qbo" }>;

const FIELD_LABELS: Record<EditedBlock["changes"][number]["field"], string> = {
  vendor: "Vendor",
  category: "Category",
  memo: "Memo",
  split_lines: "Split lines",
};

const formatDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

/** A cleared row: what QuickBooks holds, and every safe way to take it back or correct it. */
export function UndoPanel({
  transaction,
  actions,
}: {
  transaction: FeedRow;
  actions: UndoActions;
}) {
  const block = transaction.undoBlock;

  return (
    <div className="space-y-3">
      <div className="space-y-3 rounded-xl border border-emerald-300 bg-emerald-50/60 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
        <div className="flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
          <div>
            <p className="text-xs font-semibold text-foreground">
              Synced &amp; Cleared in QuickBooks ({transaction.qboEntryId})
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {transaction.qboSyncNote ?? 'Moved from QBO "For Review" to "Categorized".'}
            </p>
          </div>
        </div>

        {!block && (
          <UndoRow
            transaction={transaction}
            label="Hold to Undo in QBO"
            onHold={() => void actions.undo(transaction.id)}
          >
            {transaction.proposedAction === ActionType.Match
              ? `Aqqrue checks QuickBooks first, then unmatches the bank row. ${transaction.qboEntryId} itself is left alone.`
              : `Aqqrue checks QuickBooks first, then unmatches the bank row and voids ${transaction.qboEntryId}.`}
          </UndoRow>
        )}
      </div>

      {block?.reason === UndoBlockReason.EditedInQbo && (
        <EditedInQbo transaction={transaction} block={block} actions={actions} />
      )}
      {(block?.reason === UndoBlockReason.Reconciled ||
        block?.reason === UndoBlockReason.PeriodClosed) && (
        <Locked transaction={transaction} block={block} actions={actions} />
      )}
      {block?.reason === UndoBlockReason.Corrected && transaction.correction && (
        <div className="space-y-3 rounded-xl border border-border bg-card/60 p-4">
          <PanelTitle icon={<FilePenLine className="size-4 text-primary" />}>
            Corrected by {block.entryId}
          </PanelTitle>
          <JournalLines transaction={transaction} correction={transaction.correction} />
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            The original entry is unchanged. Undoing it now would count the correction twice.
          </p>
        </div>
      )}
    </div>
  );
}

function PanelTitle({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
      {icon}
      {children}
    </p>
  );
}

function UndoRow({
  children,
  ...hold
}: React.ComponentProps<typeof HoldToUndo> & { children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background p-3">
      <p className="min-w-[180px] flex-1 text-[11px] leading-snug text-muted-foreground">
        {children}
      </p>
      <HoldToUndo {...hold} />
    </div>
  );
}

function HoldToUndo({
  transaction,
  label,
  onHold,
}: {
  transaction: FeedRow;
  label: string;
  onHold: () => void;
}) {
  return (
    // One width for every label, so the text beside it never moves.
    <div className="flex h-9 w-[176px] items-center justify-center">
      {transaction.readiness === InFlightStatus.Undoing ? (
        <AnimatedBadge status="loading" size="md">
          Checking QBO...
        </AnimatedBadge>
      ) : (
        <HoldButton onHold={onHold} className="h-9 w-full text-xs">
          <Undo2 className="size-3.5" />
          {label}
        </HoldButton>
      )}
    </div>
  );
}

function EditedInQbo({
  transaction,
  block,
  actions,
}: {
  transaction: FeedRow;
  block: EditedBlock;
  actions: UndoActions;
}) {
  const [accepting, setAccepting] = useState(false);
  const accept = async () => {
    setAccepting(true);
    await actions.acceptQboVersion(transaction.id, block.syncToken);
    setAccepting(false);
  };

  return (
    <div className="space-y-3 rounded-xl border border-amber-400 bg-amber-50/70 p-4 dark:bg-amber-950/20">
      <div>
        <PanelTitle icon={<FilePenLine className="size-4 shrink-0 text-amber-700" />}>
          Edited in QuickBooks since Aqqrue posted it
        </PanelTitle>
        <p className="mt-1 text-[11px] leading-relaxed text-amber-900 dark:text-amber-300">
          {block.editedBy}, <RelativeTime value={block.editedAt} />. Nothing has been undone.
        </p>
      </div>

      <dl className="divide-y divide-border rounded-lg border border-border bg-background text-[11px]">
        {block.changes.map((change) => (
          <div key={change.field} className="grid gap-x-3 gap-y-1.5 p-3 sm:grid-cols-2">
            <dt className="font-semibold text-foreground sm:col-span-2">
              {FIELD_LABELS[change.field]}
            </dt>
            <dd className="text-muted-foreground">
              <span className="block text-[10px]">Aqqrue posted</span>
              <span className="break-words">{change.posted || "(empty)"}</span>
            </dd>
            <dd className="text-foreground">
              <span className="block text-[10px] text-muted-foreground">QuickBooks has now</span>
              <span className="font-medium break-words">{change.current || "(empty)"}</span>
            </dd>
          </div>
        ))}
        {block.changes.length === 0 && (
          <p className="p-3 text-muted-foreground">
            The edit was to a field Aqqrue doesn&apos;t track. Check the entry in QuickBooks.
          </p>
        )}
      </dl>

      <div className="flex flex-wrap items-center justify-between gap-2" inert={accepting}>
        <StatefulButton
          size="sm"
          state={accepting ? "loading" : "idle"}
          loadingText="Updating"
          disabled={transaction.readiness === InFlightStatus.Undoing}
          onClick={() => void accept()}
          className="h-9 w-[190px] rounded-lg"
        >
          Keep QuickBooks Version
        </StatefulButton>
        <HoldToUndo
          transaction={transaction}
          label="Hold to Undo Anyway"
          onHold={() => void actions.undo(transaction.id, block.syncToken)}
        />
      </div>
      <p className="text-[11px] leading-relaxed text-amber-900 dark:text-amber-300">
        Keeping their version updates Aqqrue and leaves the row cleared. Undoing anyway voids{" "}
        {transaction.qboEntryId}, including the changes above.
      </p>
    </div>
  );
}

function Locked({
  transaction,
  block,
  actions,
}: {
  transaction: FeedRow;
  block: Extract<UndoBlock, { reason: "reconciled" | "period_closed" }>;
  actions: UndoActions;
}) {
  const [editing, setEditing] = useState(false);
  const draft = transaction.correction;

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card/60 p-4">
      <div>
        <PanelTitle icon={<Lock className="size-4 shrink-0 text-muted-foreground" />}>
          {block.reason === UndoBlockReason.Reconciled
            ? "Can't undo: already reconciled"
            : "Can't undo: this period is closed"}
        </PanelTitle>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
          {block.reason === UndoBlockReason.Reconciled
            ? `${transaction.qboEntryId} is on the statement ending ${formatDate(block.statementEndDate)}. Undoing it would break that reconciliation.`
            : `${transaction.qboEntryId} is dated ${formatDate(transaction.date)} and the books are closed through ${formatDate(block.closedThrough)}. Undoing it would change finished financials.`}{" "}
          Nothing was changed.
        </p>
      </div>

      {transaction.proposedAction !== ActionType.Categorize ? (
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          If it is wrong, correct this{" "}
          {transaction.proposedAction === ActionType.Match ? "match" : "split"} in QuickBooks.
        </p>
      ) : editing ? (
        <CorrectionForm
          transaction={transaction}
          actions={actions}
          onClose={() => setEditing(false)}
        />
      ) : draft ? (
        <DraftCorrection
          transaction={transaction}
          correction={draft}
          actions={actions}
          onEdit={() => setEditing(true)}
        />
      ) : (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setEditing(true)}
          className="h-9 rounded-lg"
        >
          <FilePenLine className="size-3.5" />
          Correct in Open Period
        </Button>
      )}

      {!editing && !draft && (
        <UndoRow
          transaction={transaction}
          label="Hold to Try Again"
          onHold={() => void actions.undo(transaction.id)}
        >
          Reopened it in QuickBooks? Try again. Aqqrue checks before it changes anything.
        </UndoRow>
      )}
    </div>
  );
}

function CorrectionForm({
  transaction,
  actions,
  onClose,
}: {
  transaction: FeedRow;
  actions: UndoActions;
  onClose: () => void;
}) {
  const [category, setCategory] = useState(transaction.correction?.toCategory);
  const [memo, setMemo] = useState(
    transaction.correction?.memo ??
      `Reclass ${transaction.cleanMerchant} ${transaction.qboEntryId}`,
  );
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!category) return;
    setSaving(true);
    const saved = await actions.saveCorrection(transaction.id, { toCategory: category, memo });
    setSaving(false);
    if (saved) onClose();
  };

  return (
    <div className="space-y-3 border-t border-border pt-3">
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Moves ${formatMoney(transaction.amount)} to the right category with a journal entry dated
        today. The bank balance and the original entry don&apos;t change.
      </p>
      <div>
        <span className="block text-[11px] font-medium text-muted-foreground">
          Correct category
        </span>
        <Select
          value={category}
          onValueChange={(value) => setCategory(CATEGORIES.find((c) => c === value))}
          className="mt-1"
        >
          <SelectTrigger className="h-9 rounded-lg px-2.5 text-xs font-medium">
            <SelectValue placeholder="Choose category" />
          </SelectTrigger>
          <SelectContent>
            <div className="max-h-56 overflow-y-auto">
              {CATEGORIES.filter((c) => c !== transaction.proposedCategory).map((c) => (
                <SelectItem key={c} value={c} className="text-xs">
                  {c}
                </SelectItem>
              ))}
            </div>
          </SelectContent>
        </Select>
      </div>
      <Input
        id="correction-memo"
        label="Memo"
        type="text"
        value={memo}
        maxLength={500}
        onChange={setMemo}
        classNames={{
          root: "gap-1",
          label: "px-0 text-[11px] font-medium text-muted-foreground",
          field: "h-9 rounded-lg bg-background",
          input: "px-2.5 text-xs",
        }}
      />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onClose} className="h-9 rounded-lg">
          Cancel
        </Button>
        <Button
          size="sm"
          disabled={!category || saving}
          onClick={() => void save()}
          className="h-9 rounded-lg"
        >
          Save Draft
        </Button>
      </div>
    </div>
  );
}

function DraftCorrection({
  transaction,
  correction,
  actions,
  onEdit,
}: {
  transaction: FeedRow;
  correction: NonNullable<Transaction["correction"]>;
  actions: UndoActions;
  onEdit: () => void;
}) {
  const [posting, setPosting] = useState(false);
  const approve = async () => {
    setPosting(true);
    await actions.approveCorrection(transaction.id);
    setPosting(false);
  };

  return (
    <div className="space-y-3 border-t border-border pt-3" inert={posting}>
      <p className="text-[11px] font-semibold text-foreground">
        Draft correction. This is what will post to QuickBooks:
      </p>
      <JournalLines transaction={transaction} correction={correction} />
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void actions.discardCorrection(transaction.id)}
          className="h-9 rounded-lg"
        >
          Discard
        </Button>
        <Button variant="outline" size="sm" onClick={onEdit} className="h-9 rounded-lg">
          Edit
        </Button>
        <StatefulButton
          size="sm"
          state={posting ? "loading" : "idle"}
          loadingText="Posting to QBO"
          onClick={() => void approve()}
          className="h-9 w-[176px] rounded-lg"
        >
          Approve Correction
        </StatefulButton>
      </div>
    </div>
  );
}

function JournalLines({
  transaction,
  correction,
}: {
  transaction: FeedRow;
  correction: NonNullable<Transaction["correction"]>;
}) {
  // Money in was credited to its category, so moving it runs the other way.
  const [debit, credit] =
    transaction.amount < 0
      ? [correction.toCategory, correction.fromCategory]
      : [correction.fromCategory, correction.toCategory];
  const amount = `$${formatMoney(correction.amount)}`;

  return (
    <div className="rounded-lg border border-border bg-background p-3 text-[11px]">
      <table className="w-full tabular-nums">
        <thead className="text-left text-[10px] text-muted-foreground">
          <tr>
            <th className="pb-1.5 font-medium">Journal entry · {formatDate(correction.date)}</th>
            <th className="w-20 pb-1.5 text-right font-medium">Debit</th>
            <th className="w-20 pb-1.5 text-right font-medium">Credit</th>
          </tr>
        </thead>
        <tbody className="text-foreground">
          <tr>
            <td className="py-0.5">{debit}</td>
            <td className="text-right">{amount}</td>
            <td className="text-right text-muted-foreground">–</td>
          </tr>
          <tr>
            <td className="py-0.5">{credit}</td>
            <td className="text-right text-muted-foreground">–</td>
            <td className="text-right">{amount}</td>
          </tr>
        </tbody>
      </table>
      {correction.memo && (
        <p className="mt-2 border-t border-border pt-2 break-words text-muted-foreground">
          {correction.memo}
        </p>
      )}
    </div>
  );
}

/** Where a cleared row's undo stands, in a word or two. Null when nothing has stopped it. */
export function undoStatus(transaction: FeedRow) {
  if (transaction.correction?.status === CorrectionStatus.Draft) return "Correction Drafted";
  switch (transaction.undoBlock?.reason) {
    case UndoBlockReason.Reconciled:
      return "Reconciled";
    case UndoBlockReason.PeriodClosed:
      return "Period Closed";
    case UndoBlockReason.EditedInQbo:
      return "Edited in QBO";
    case UndoBlockReason.Corrected:
      return "Corrected";
    default:
      return null;
  }
}

/** The icon that goes with `undoStatus`. */
export function UndoStatusIcon({ transaction }: { transaction: FeedRow }) {
  const locked =
    transaction.undoBlock?.reason === UndoBlockReason.Reconciled ||
    transaction.undoBlock?.reason === UndoBlockReason.PeriodClosed;
  const Icon = locked && !transaction.correction ? Lock : FilePenLine;
  return <Icon className="size-3 shrink-0" />;
}
