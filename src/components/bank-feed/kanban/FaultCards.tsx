"use client";

import { Link2, RefreshCw } from "lucide-react";
import { AnimatedBadge } from "@/components/motion/animated-badge";
import type { Account } from "@/lib/api";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { isUnconfirmed } from "@/lib/bank-feed/row-rules";
import { useBankFeedActions } from "../bank-feed-actions";
import { confirmFinishMatch, confirmPull, confirmRecheck } from "../confirm/confirmations";
import { CardActions, CardAmount, CardButton, CardTitle, CardTone, KanbanCard } from "./KanbanCard";
import { useKanban } from "./kanban-context";

/** An account whose pull from QuickBooks stopped before every row arrived. */
export function PullGapCard({ account }: { account: Account }) {
  const { pullAccount, showTable } = useBankFeedActions();
  const { askToConfirm } = useKanban();
  const { aqqruePulledCount: pulled, qboForReviewCount: expected } = account;

  // A failure has already been shown as a toast.
  const pull = () =>
    pullAccount(account.id).then(
      () => true,
      () => false,
    );

  return (
    <article className="flex flex-col gap-2.5 rounded-xl border border-amber-400/70 bg-background p-3.5 shadow-2xs">
      <div className="flex items-center justify-between gap-2">
        <AnimatedBadge status="warning" size="sm">
          Pull Gap · {pulled}/{expected}
        </AnimatedBadge>
        <span className="font-mono text-[10px] text-muted-foreground">{account.mask}</span>
      </div>
      <div>
        <p className="text-xs font-semibold text-foreground">{account.name}</p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
          QBO shows {expected} in For Review; Aqqrue pulled {pulled}. Retry pulls only the missing
          rows and keeps edits.
        </p>
      </div>
      <CardActions>
        <CardButton
          aria-haspopup="dialog"
          onClick={() => askToConfirm(confirmPull(account, pull))}
          className="min-w-[146px] bg-amber-600 font-semibold text-white hover:bg-amber-700"
        >
          <RefreshCw className="size-3" />
          Retry (Keep Edits)
        </CardButton>
        <CardButton variant="outline" onClick={showTable}>
          Feed →
        </CardButton>
      </CardActions>
    </article>
  );
}

/** A row whose entry is in QuickBooks, but whose bank row hasn't cleared. */
export function MatchFaultCard({ transaction }: { transaction: FeedRow }) {
  const { openTransaction, finishMatch, recheck } = useBankFeedActions();
  const { askToConfirm, labelAccount } = useKanban();
  const unconfirmed = isUnconfirmed(transaction);
  const account = labelAccount(transaction.accountId);

  return (
    <KanbanCard transaction={transaction} tone={CardTone.Fault}>
      <button
        type="button"
        aria-label={`Inspect ${transaction.cleanMerchant}`}
        onClick={() => openTransaction(transaction.id)}
        className="flex w-full flex-col gap-2 text-left"
      >
        <div className="flex w-full items-center justify-between gap-2">
          <AnimatedBadge status="warning" size="sm">
            {unconfirmed
              ? `Check Timeout · ${transaction.qboEntryId}`
              : `Match Failed · ${transaction.qboEntryId}`}
          </AnimatedBadge>
          <CardAmount transaction={transaction} />
        </div>
        <div>
          <CardTitle transaction={transaction} />
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            {unconfirmed
              ? "Approved & sent to QBO, but clearance check timed out. Re-check QBO before re-posting."
              : "Entry created in QuickBooks ledger, but bank-feed row failed to match. Do not re-create entry."}
          </p>
        </div>
      </button>
      <CardActions>
        <CardButton
          aria-haspopup="dialog"
          onClick={() =>
            askToConfirm(
              unconfirmed
                ? confirmRecheck(transaction, account, () => recheck(transaction.id))
                : confirmFinishMatch(transaction, account, () => finishMatch(transaction.id)),
            )
          }
          className="bg-amber-700 text-white hover:bg-amber-800"
        >
          {unconfirmed ? (
            <>
              <RefreshCw className="size-3" />
              Re-check QBO
            </>
          ) : (
            <>
              <Link2 className="size-3" />
              Finish Matching
            </>
          )}
        </CardButton>
        <CardButton variant="outline" onClick={() => openTransaction(transaction.id)}>
          Inspect
        </CardButton>
      </CardActions>
    </KanbanCard>
  );
}
