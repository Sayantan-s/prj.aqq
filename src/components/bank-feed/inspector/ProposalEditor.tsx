"use client";

import { AlertTriangle, MessageSquare } from "lucide-react";
import { Button } from "@/components/motion/button/base";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { parseContact } from "@/lib/bank-feed/contact";
import { ActionType, Readiness } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { formatSignedMoney } from "@/lib/bank-feed/money";
import type { RoutineCluster } from "@/lib/bank-feed/routine-clusters";
import { useBankFeedActions } from "../bank-feed-actions";
import { ActionPicker } from "./ActionPicker";
import { ExpenseEditor } from "./ExpenseEditor";
import { MatchPicker } from "./MatchPicker";
import { SplitEditor } from "./split/SplitEditor";

/** What will be posted: the kind of entry, and the fields that kind needs. */
export function ProposalEditor({
  transaction,
  cluster,
  contactName,
}: {
  transaction: FeedRow;
  cluster?: RoutineCluster;
  contactName: string;
}) {
  const { proposedAction, matchCandidates } = transaction;
  const risksDoubleCount = matchCandidates.length > 0 && proposedAction === ActionType.Categorize;

  return (
    <>
      <ActionPicker transaction={transaction} />
      {risksDoubleCount && <DoubleCountWarning amount={transaction.amount} />}
      {proposedAction === ActionType.Categorize && (
        <ExpenseEditor transaction={transaction} cluster={cluster} />
      )}
      {proposedAction === ActionType.Match && <MatchPicker transaction={transaction} />}
      {proposedAction === ActionType.Split && <SplitEditor transaction={transaction} />}
      <AskClientPrompt transaction={transaction} contactName={contactName} />
    </>
  );
}

function DoubleCountWarning({ amount }: { amount: number }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50/70 p-3 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      <div>
        <p className="font-semibold">Double-Count Risk</p>
        <p className="mt-0.5 text-[11px]">
          Bill Payment #104 ({formatSignedMoney(amount)}) already exists in QuickBooks. Creating a
          new Expense will record -$4,800 instead of -$2,400.
        </p>
      </div>
    </div>
  );
}

function AskClientPrompt({
  transaction,
  contactName,
}: {
  transaction: FeedRow;
  contactName: string;
}) {
  const { askClient } = useBankFeedActions();
  const { greeting } = parseContact(contactName);
  const isWaiting = transaction.readiness === Readiness.WaitingOnClient;

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-border px-3.5 py-2.5">
      <span className="text-xs text-muted-foreground">
        {isWaiting && transaction.askedAt ? (
          <>
            Asked {greeting} <RelativeTime value={transaction.askedAt} />. You can keep working
            meanwhile.
          </>
        ) : (
          `Need clarification from ${greeting}?`
        )}
      </span>
      <Button
        variant="outline"
        size="sm"
        onClick={() => askClient(transaction.id)}
        className="h-7 shrink-0 rounded-lg px-2.5 text-[11px]"
      >
        <MessageSquare className="size-3" />
        {transaction.clientMessages.length > 0 ? "Open Chat" : "Ask Client"}
      </Button>
    </div>
  );
}
