"use client";

import { useState } from "react";
import { Button } from "@/components/motion/button/base";
import { StatefulButton } from "@/components/motion/button/stateful";
import type { Correction } from "@/lib/api";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { useBankFeedActions } from "../bank-feed-actions";
import { JournalLines } from "./JournalLines";

export function DraftCorrection({
  transaction,
  correction,
  onEdit,
}: {
  transaction: FeedRow;
  correction: Correction;
  onEdit: () => void;
}) {
  const { approveCorrection, discardCorrection } = useBankFeedActions();
  const [posting, setPosting] = useState(false);
  const approve = async () => {
    setPosting(true);
    await approveCorrection(transaction.id);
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
          onClick={() => void discardCorrection(transaction.id)}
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
