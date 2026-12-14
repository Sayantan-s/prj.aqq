"use client";

import { AlertTriangle, Link2, RefreshCw } from "lucide-react";
import { Button } from "@/components/motion/button/base";
import { Readiness } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { formatSignedMoney } from "@/lib/bank-feed/money";
import { isUnconfirmed } from "@/lib/bank-feed/row-rules";
import { useBankFeedActions } from "../bank-feed-actions";

/** Finishes a post that stopped half-way. Neither path creates the entry again. */
export function MatchRecovery({ transaction }: { transaction: FeedRow }) {
  const { recheck, finishMatch } = useBankFeedActions();
  if (transaction.readiness !== Readiness.MatchPending) return null;

  const { id, qboEntryId, amount } = transaction;
  const unconfirmed = isUnconfirmed(transaction);

  return (
    <div className="space-y-3 rounded-xl border border-amber-400 bg-amber-50/70 p-4 dark:bg-amber-950/20">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" />
        <div>
          <p className="text-xs font-semibold text-amber-950 dark:text-amber-200">
            {unconfirmed
              ? `Approve & Check Unconfirmed: ${qboEntryId} Clearance Timed Out`
              : `Partial QBO Sync Fault: ${qboEntryId} Created, Bank Row Unmatched`}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-amber-900 dark:text-amber-300">
            {unconfirmed
              ? `Aqqrue sent ${qboEntryId} to QuickBooks, but the QBO verification check timed out before confirming "Categorized". Re-check QBO before re-posting to avoid duplicates.`
              : `Step 1 (Public API) created ${qboEntryId} in QuickBooks, but Step 2 (clearing the bank-feed row) failed. Do not re-approve from scratch or QBO will double-count ${formatSignedMoney(amount)}.`}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => void (unconfirmed ? recheck(id) : finishMatch(id))}
          className="w-full rounded-lg bg-amber-700 text-white hover:bg-amber-800"
        >
          {unconfirmed ? (
            <>
              <RefreshCw className="size-3.5" />
              Re-check QBO Clearance Status
            </>
          ) : (
            <>
              <Link2 className="size-3.5" />
              Finish Matching in QBO (Do Not Re-create Entry)
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
