import type { Account } from "@/lib/api";
import { missingRowCount } from "@/lib/bank-feed/account";
import { ActionType, Category } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { formatDollars, formatSignedMoney } from "@/lib/bank-feed/money";
import { selectedMatch } from "@/lib/bank-feed/row-rules";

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

type Run = Confirmation["run"];

export function confirmPull(account: Account, run: Run): Confirmation {
  const missing = Math.max(1, missingRowCount(account));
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
      bankRowFact(transaction, accountLabel),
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
      bankRowFact(transaction, accountLabel),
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
  return {
    id: `approve-${transaction.id}`,
    busyLabel: "Posting",
    run,
    ...APPROVALS[transaction.proposedAction](transaction, bankRowFact(transaction, accountLabel)),
  };
}

type Fact = Confirmation["facts"][number];
type Approval = Omit<Confirmation, "id" | "busyLabel" | "run">;

const APPROVALS: Record<ActionType, (transaction: FeedRow, bankRow: Fact) => Approval> = {
  [ActionType.Match]: approveMatch,
  [ActionType.Split]: approveSplit,
  [ActionType.Categorize]: approveExpense,
};

function approveMatch(transaction: FeedRow, bankRow: Fact): Approval {
  const entry = selectedMatch(transaction);
  const entryFacts = entry
    ? [
        { label: "QuickBooks entry", value: `${entry.qboRef} · ${formatDollars(entry.amount)}` },
        { label: "Entry date", value: entry.date },
        { label: "Entry memo", value: entry.memo },
      ]
    : [];
  return {
    title: `Match ${transaction.cleanMerchant} to ${entry?.qboRef ?? "this entry"}?`,
    facts: [bankRow, ...entryFacts],
    effect:
      "Links the bank row to this existing entry and moves it to Categorized. No new entry is created.",
    confirmLabel: "Approve & match",
  };
}

function approveSplit({ cleanMerchant, splitLines }: FeedRow, bankRow: Fact): Approval {
  return {
    title: `Post ${cleanMerchant} as a ${splitLines.length}-line split?`,
    facts: [
      bankRow,
      ...splitLines.map((line, i) => ({
        label: `${i + 1}. ${line.category}`,
        value: formatDollars(line.amount),
      })),
    ],
    effect:
      "Creates one split entry in QuickBooks, then matches the bank row and moves it to Categorized.",
    confirmLabel: "Approve & post",
  };
}

function approveExpense(transaction: FeedRow, bankRow: Fact): Approval {
  const { cleanMerchant, proposedCategory, vendorName, memo } = transaction;
  return {
    title: `Post ${cleanMerchant} to QuickBooks?`,
    facts: [
      bankRow,
      { label: "Category", value: proposedCategory },
      { label: "Vendor", value: vendorName || "None" },
      ...(memo ? [{ label: "Memo", value: memo }] : []),
    ],
    warning:
      proposedCategory === Category.Uncategorized
        ? "No category has been chosen yet. Cancel and open the drawer to pick one."
        : undefined,
    effect:
      "Creates one expense in QuickBooks, then matches the bank row and moves it to Categorized.",
    confirmLabel: "Approve & post",
  };
}

export function confirmApproveBatch(transactions: FeedRow[], run: Run): Confirmation {
  const total = transactions.length;
  const matched = transactions.filter((t) => t.proposedAction === ActionType.Match).length;
  const created = total - matched;
  const uncategorized = transactions.filter(
    (t) =>
      t.proposedAction === ActionType.Categorize && t.proposedCategory === Category.Uncategorized,
  ).length;

  return {
    id: "approve-batch",
    title: `Approve ${countOf(total, "row")} and post to QuickBooks?`,
    facts: [
      { label: "Total", value: summarize(transactions) },
      {
        label: "Lowest AI confidence",
        value: `${Math.min(...transactions.map((t) => t.aiConfidence))}%`,
      },
      ...factsByDestination(transactions),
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
    confirmLabel: `Approve ${total}`,
    busyLabel: "Posting",
    run,
  };
}

const DESTINATIONS: Record<ActionType, (transaction: FeedRow) => string> = {
  [ActionType.Match]: () => "Matched to existing entries",
  [ActionType.Split]: () => "Split entries",
  [ActionType.Categorize]: ({ proposedCategory }) => proposedCategory,
};

/** One line per category, largest first. */
function factsByDestination(transactions: FeedRow[]): Fact[] {
  const groups = new Map<string, FeedRow[]>();
  for (const transaction of transactions) {
    const destination = DESTINATIONS[transaction.proposedAction](transaction);
    groups.set(destination, [...(groups.get(destination) ?? []), transaction]);
  }
  return [...groups]
    .toSorted(([, a], [, b]) => totalOf(b) - totalOf(a))
    .map(([label, rows]) => ({ label, value: summarize(rows) }));
}

const totalOf = (transactions: FeedRow[]) =>
  transactions.reduce((sum, { amount }) => sum + Math.abs(amount), 0);

const summarize = (transactions: FeedRow[]) =>
  `${countOf(transactions.length, "row")} · ${formatDollars(totalOf(transactions))}`;

const bankRowFact = ({ amount }: FeedRow, accountLabel: string): Fact => ({
  label: "Bank row",
  value: `${accountLabel} · ${formatSignedMoney(amount)}`,
});

const countOf = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;
