"use client";

import { useId } from "react";
import { RadioGroup, RadioGroupItem } from "@/components/motion/radio";
import type { MatchCandidate } from "@/lib/api";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { formatMoney } from "@/lib/bank-feed/money";
import { useBankFeedActions } from "../bank-feed-actions";

/** Entries already in QuickBooks that this bank row could belong to. */
export function MatchPicker({ transaction }: { transaction: FeedRow }) {
  const { edit } = useBankFeedActions();
  const headingId = useId();
  const { id, matchCandidates, selectedMatchId } = transaction;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span id={headingId} className="text-xs font-semibold text-foreground">
          Existing Open Entries in QuickBooks
        </span>
        <span className="text-[11px] text-muted-foreground">
          Select 1 to link without duplicate
        </span>
      </div>

      {matchCandidates.length > 0 && (
        <RadioGroup
          aria-labelledby={headingId}
          value={selectedMatchId ?? ""}
          onValueChange={(matchId) => {
            if (matchId !== selectedMatchId) edit(id, { selectedMatchId: matchId });
          }}
          className="gap-2.5"
        >
          {matchCandidates.map((candidate) => (
            <MatchOption key={candidate.id} candidate={candidate} />
          ))}
        </RadioGroup>
      )}
    </div>
  );
}

function MatchOption({ candidate }: { candidate: MatchCandidate }) {
  return (
    <RadioGroupItem
      value={candidate.id}
      // The whole card is the radio's label, so a click anywhere picks it.
      className="flex w-full rounded-xl border border-border bg-background p-3 transition-[scale,background-color,border-color,box-shadow] duration-150 ease-(--ease-out) not-has-data-[state=checked]:hover:border-border-strong not-has-data-[state=checked]:hover:bg-card/70 active:scale-[0.99] has-data-[state=checked]:border-primary has-data-[state=checked]:bg-primary/[0.06] has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-primary/30 motion-reduce:active:scale-100"
      label={
        <span className="flex items-center justify-between gap-2 text-xs font-semibold">
          <span className="min-w-0">
            {candidate.qboRef} · {candidate.vendor}
          </span>
          <span className="shrink-0 rounded-full bg-muted px-2 text-[10px] tabular-nums">
            {candidate.matchScore}% match
          </span>
        </span>
      }
      description={
        <span className="mt-1 flex flex-col gap-1 text-[11px]">
          <span className="tabular-nums">
            {candidate.date} · ${formatMoney(candidate.amount)} · &ldquo;{candidate.memo}&rdquo;
          </span>
          {/* Often the only difference between two candidates. */}
          <span className="text-foreground">{candidate.reasons.join(" · ")}</span>
        </span>
      }
    />
  );
}
