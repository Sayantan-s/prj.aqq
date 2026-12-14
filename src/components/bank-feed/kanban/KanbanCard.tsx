"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/motion/button/base";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { formatSignedMoney } from "@/lib/bank-feed/money";
import { cn } from "@/lib/utils";
import { useKanban } from "./kanban-context";

export const CardTone = {
  Plain: "plain",
  Fault: "fault",
  Reply: "reply",
  Blocked: "blocked",
} as const;
export type CardTone = (typeof CardTone)[keyof typeof CardTone];

const SELECTED =
  "border-primary/70 bg-gradient-to-br from-primary/[0.11] via-emerald-500/[0.04] to-background";

const TONES: Record<CardTone, { idle: string; selected: string }> = {
  [CardTone.Plain]: { idle: "border-border hover:border-border-strong", selected: SELECTED },
  [CardTone.Blocked]: {
    idle: "border-rose-300 hover:border-border-strong dark:border-rose-900",
    selected: SELECTED,
  },
  [CardTone.Fault]: {
    idle: "border-amber-400/80 hover:border-amber-500",
    selected:
      "border-amber-500 bg-gradient-to-br from-amber-500/[0.12] via-amber-400/[0.04] to-background dark:from-amber-500/[0.2]",
  },
  [CardTone.Reply]: {
    idle: "border-sky-300 hover:border-sky-500",
    selected:
      "border-sky-500 bg-gradient-to-br from-sky-500/[0.12] via-sky-400/[0.04] to-background dark:from-sky-500/[0.2]",
  },
};

/** One row on the board, highlighted while it is open in the inspector. */
export function KanbanCard({
  transaction,
  tone = CardTone.Plain,
  children,
}: {
  transaction: FeedRow;
  tone?: CardTone;
  children: ReactNode;
}) {
  const { selectedTransactionId } = useKanban();
  return (
    <article
      className={cn(
        "flex flex-col gap-2.5 rounded-xl border bg-background p-3.5 transition-[border-color,background-color] duration-150 ease-(--ease-out)",
        TONES[tone].idle,
        selectedTransactionId === transaction.id && TONES[tone].selected,
      )}
    >
      {children}
    </article>
  );
}

/** The merchant and the account it was charged to. */
export function CardTitle({ transaction }: { transaction: FeedRow }) {
  const { labelAccount } = useKanban();
  return (
    <p className="text-xs font-semibold text-foreground">
      {transaction.cleanMerchant} · {labelAccount(transaction.accountId)}
    </p>
  );
}

export function CardAmount({ transaction }: { transaction: FeedRow }) {
  return (
    <span className="text-xs font-semibold text-foreground tabular-nums">
      {formatSignedMoney(transaction.amount)}
    </span>
  );
}

/** The row under a card's text: what to do next, then a way to look closer. */
export function CardActions({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-between gap-2 pt-1">{children}</div>;
}

export function CardButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button size="sm" {...props} className={cn("h-7 rounded-lg px-2.5 text-[11px]", className)} />
  );
}
