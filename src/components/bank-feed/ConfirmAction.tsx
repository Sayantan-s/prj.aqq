"use client";

import { TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/motion/button/base";
import { StatefulButton } from "@/components/motion/button/stateful";
import { MorphingModal } from "@/components/motion/morphing-modal";
import type { Account } from "@/lib/api";
import { ActionType } from "@/lib/bank-feed/enums";
import { formatMoney, formatSignedMoney } from "@/lib/bank-feed/money";
import type { FeedRow } from "@/lib/bank-feed/feed-row";

/** What the accountant is asked before something is saved, as it stood when they asked for it. */
export interface Confirmation {
  id: string;
  title: string;
  facts: { label: string; value: string }[];
  effect: string;
  warning?: string;
  confirmLabel: string;
  busyLabel: string;
  /** Resolves to false if it failed, which keeps the dialog open to try again. */
  run: () => Promise<boolean>;
}

export function ConfirmAction({
  confirmation,
  onClose,
}: {
  confirmation: Confirmation | null;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  const confirm = async () => {
    if (!confirmation || busy) return;
    // Both buttons are about to be disabled, which would drop focus out of the dialog.
    bodyRef.current?.focus();
    setBusy(true);
    const done = await confirmation.run();
    setBusy(false);
    if (done) onClose();
  };

  return (
    <MorphingModal
      viewId={confirmation?.id ?? null}
      // Closing part-way would hide whether it worked.
      onClose={() => !busy && onClose()}
      placement="center"
      className="max-w-md"
    >
      {confirmation && (
        <div ref={bodyRef} tabIndex={-1} aria-busy={busy} className="outline-none">
          <h2 className="text-base font-semibold tracking-tight text-balance text-foreground">
            {confirmation.title}
          </h2>

          <dl className="mt-4 max-h-[40vh] divide-y divide-border overflow-y-auto rounded-xl border border-border bg-card/60 px-3.5 text-xs">
            {confirmation.facts.map(({ label, value }) => (
              <div key={label} className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="shrink-0 text-muted-foreground">{label}</dt>
                <dd className="text-right font-medium text-pretty text-foreground tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          {confirmation.warning && (
            <p className="mt-3 flex gap-2 rounded-lg bg-amber-500/15 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              {confirmation.warning}
            </p>
          )}

          <p className="mt-3 text-xs leading-relaxed text-pretty text-muted-foreground">
            {confirmation.effect}
          </p>

          {/* Cancel comes first so it takes focus, and Enter can't confirm by accident. */}
          <div className="mt-5 grid grid-cols-2 gap-2">
            <Button variant="outline" disabled={busy} onClick={onClose} className="rounded-lg">
              Cancel
            </Button>
            <StatefulButton
              state={busy ? "loading" : "idle"}
              loadingText={confirmation.busyLabel}
              onClick={() => void confirm()}
              className="rounded-lg px-3"
            >
              {confirmation.confirmLabel}
            </StatefulButton>
          </div>
        </div>
      )}
    </MorphingModal>
  );
}

type Run = Confirmation["run"];

export function confirmPull(account: Account, run: Run): Confirmation {
  const missing = Math.max(1, account.qboForReviewCount - account.aqqruePulledCount);
  const rows = missing === 1 ? "row" : "rows";
  return {
    id: `pull-${account.id}`,
    title: `Pull ${missing} missing ${rows} from ${account.name}?`,
    facts: [
      { label: "For Review in QuickBooks", value: `${account.qboForReviewCount} rows` },
      { label: "Already in Aqqrue", value: `${account.aqqruePulledCount} rows` },
    ],
    effect: "Adds only the missing rows and keeps your edits. Nothing is written to QuickBooks.",
    confirmLabel: `Pull ${missing} ${rows}`,
    busyLabel: "Pulling",
    run,
  };
}

export function confirmFinishMatch(
  transaction: FeedRow,
  accountLabel: string,
  run: Run,
): Confirmation {
  return {
    id: `finish-${transaction.id}`,
    title: `Finish matching ${transaction.cleanMerchant}?`,
    facts: [
      { label: "Bank row", value: `${accountLabel} · ${formatSignedMoney(transaction.amount)}` },
      { label: "QuickBooks entry", value: transaction.qboEntryId ?? "Unknown" },
    ],
    effect:
      "Links the bank row to the entry already in QuickBooks and moves it to Categorized. No new entry is created.",
    confirmLabel: "Finish matching",
    busyLabel: "Matching",
    run,
  };
}

export function confirmRecheck(transaction: FeedRow, accountLabel: string, run: Run): Confirmation {
  return {
    id: `recheck-${transaction.id}`,
    title: `Re-check ${transaction.cleanMerchant} in QuickBooks?`,
    facts: [
      { label: "Bank row", value: `${accountLabel} · ${formatSignedMoney(transaction.amount)}` },
      { label: "QuickBooks entry", value: transaction.qboEntryId ?? "Unknown" },
    ],
    effect:
      "Checks whether this entry reached Categorized and updates the row here. Nothing is posted again.",
    confirmLabel: "Re-check",
    busyLabel: "Checking",
    run,
  };
}

export function confirmApprove(transaction: FeedRow, accountLabel: string, run: Run): Confirmation {
  const bankRow = {
    label: "Bank row",
    value: `${accountLabel} · ${formatSignedMoney(transaction.amount)}`,
  };
  const common = { id: `approve-${transaction.id}`, busyLabel: "Posting", run };

  if (transaction.proposedAction === ActionType.Match) {
    const entry = transaction.matchCandidates.find((c) => c.id === transaction.selectedMatchId);
    return {
      ...common,
      title: `Match ${transaction.cleanMerchant} to ${entry?.qboRef ?? "this entry"}?`,
      facts: [
        bankRow,
        ...(entry
          ? [
              {
                label: "QuickBooks entry",
                value: `${entry.qboRef} · $${formatMoney(entry.amount)}`,
              },
              { label: "Entry date", value: entry.date },
              { label: "Entry memo", value: entry.memo },
            ]
          : []),
      ],
      effect:
        "Links the bank row to this existing entry and moves it to Categorized. No new entry is created.",
      confirmLabel: "Approve & match",
    };
  }

  if (transaction.proposedAction === ActionType.Split) {
    return {
      ...common,
      title: `Post ${transaction.cleanMerchant} as a ${transaction.splitLines.length}-line split?`,
      facts: [
        bankRow,
        ...transaction.splitLines.map((line, i) => ({
          label: `${i + 1}. ${line.category}`,
          value: `$${formatMoney(line.amount)}`,
        })),
      ],
      effect:
        "Creates one split entry in QuickBooks, then matches the bank row and moves it to Categorized.",
      confirmLabel: "Approve & post",
    };
  }

  return {
    ...common,
    title: `Post ${transaction.cleanMerchant} to QuickBooks?`,
    facts: [
      bankRow,
      { label: "Category", value: transaction.proposedCategory },
      { label: "Vendor", value: transaction.vendorName || "None" },
      ...(transaction.memo ? [{ label: "Memo", value: transaction.memo }] : []),
    ],
    warning: transaction.proposedCategory.startsWith("Uncategorized")
      ? "No category has been chosen yet. Cancel and open the drawer to pick one."
      : undefined,
    effect:
      "Creates one expense in QuickBooks, then matches the bank row and moves it to Categorized.",
    confirmLabel: "Approve & post",
  };
}

export function confirmApproveBatch(transactions: FeedRow[], run: Run): Confirmation {
  const matched = transactions.filter(
    (transaction) => transaction.proposedAction === ActionType.Match,
  ).length;
  const created = transactions.length - matched;
  const uncategorized = transactions.filter(
    (transaction) =>
      transaction.proposedAction === ActionType.Categorize &&
      transaction.proposedCategory.startsWith("Uncategorized"),
  ).length;

  const groups = new Map<string, { count: number; total: number }>();
  for (const transaction of transactions) {
    const name =
      transaction.proposedAction === ActionType.Match
        ? "Matched to existing entries"
        : transaction.proposedAction === ActionType.Split
          ? "Split entries"
          : transaction.proposedCategory;
    const group = groups.get(name) ?? { count: 0, total: 0 };
    groups.set(name, {
      count: group.count + 1,
      total: group.total + Math.abs(transaction.amount),
    });
  }
  const summary = (count: number, total: number) =>
    `${countOf(count, "row")} · $${formatMoney(total)}`;

  return {
    id: "approve-batch",
    title: `Approve ${countOf(transactions.length, "row")} and post to QuickBooks?`,
    facts: [
      {
        label: "Total",
        value: summary(
          transactions.length,
          transactions.reduce((sum, transaction) => sum + Math.abs(transaction.amount), 0),
        ),
      },
      {
        label: "Lowest AI confidence",
        value: `${Math.min(...transactions.map((transaction) => transaction.aiConfidence))}%`,
      },
      ...[...groups]
        .toSorted(([, a], [, b]) => b.total - a.total)
        .map(([label, { count, total }]) => ({ label, value: summary(count, total) })),
    ],
    warning:
      uncategorized > 0
        ? `${countOf(uncategorized, "row")} still uncategorized. Cancel to pick a category first.`
        : undefined,
    effect: [
      created > 0 && `Creates ${created} new ${created === 1 ? "entry" : "entries"} in QuickBooks.`,
      matched > 0 && `Links ${countOf(matched, "row")} to existing entries.`,
      "Bank rows then move to Categorized. If one doesn't match, the rest still go through.",
    ]
      .filter(Boolean)
      .join(" "),
    confirmLabel: `Approve ${transactions.length}`,
    busyLabel: "Posting",
    run,
  };
}

const countOf = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;
