"use client";

import { GitMerge, Sparkles, Split } from "lucide-react";
import { ActionType } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { cn } from "@/lib/utils";
import { useBankFeedActions } from "../bank-feed-actions";

const ACTIONS = [
  { type: ActionType.Categorize, label: "Create Expense", Icon: Sparkles },
  { type: ActionType.Match, label: "Match QBO", Icon: GitMerge },
  { type: ActionType.Split, label: "Split / Task", Icon: Split },
];

export function ActionPicker({ transaction }: { transaction: FeedRow }) {
  const { edit } = useBankFeedActions();
  return (
    <div>
      <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
        QBO Action
      </span>
      <div className="mt-1.5 grid grid-cols-3 gap-2">
        {ACTIONS.map(({ type, label, Icon }) => {
          const active = transaction.proposedAction === type;
          return (
            <button
              key={type}
              type="button"
              onClick={() => edit(transaction.id, { proposedAction: type })}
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
  );
}
