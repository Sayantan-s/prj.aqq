"use client";

import { ChevronRight } from "lucide-react";
import { useState } from "react";
import type { ClientSummary } from "@/lib/api";
import { Readiness } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { formatSignedMoney } from "@/lib/bank-feed/money";
import { isUnconfirmed } from "@/lib/bank-feed/row-rules";
import { EmptySection, LogSection } from "./LogSection";
import { EntryRowsSkeleton } from "./skeletons";

/** Approving a batch can clear dozens at once, which would push the activity out of sight. */
const CLEARED_PREVIEW = 4;
/** Until the client's summary arrives, expect a couple, so what's below doesn't get pushed down. */
const EXPECTED_STUCK = 2;

interface EntrySectionProps {
  transactions: FeedRow[];
  stats: ClientSummary["stats"] | undefined;
  loading: boolean;
  onOpenRow: (transactionId: string) => void;
}

/** Entries QuickBooks has whose bank rows still need matching or checking. */
export function StuckEntries({ transactions, stats, loading, onOpenRow }: EntrySectionProps) {
  const stuck = transactions.filter((row) => row.readiness === Readiness.MatchPending);
  const count = loading ? (stats?.qboFaultCount ?? EXPECTED_STUCK) : stuck.length;
  if (count === 0) return null;

  return (
    <LogSection title="In QuickBooks, not cleared yet" value={count} loading={loading} tone="amber">
      {loading ? (
        <EntryRowsSkeleton count={count} />
      ) : (
        stuck.map((row) => (
          <EntryRow
            key={row.id}
            transaction={row}
            detail={
              isUnconfirmed(row)
                ? "Created. QuickBooks didn't confirm it cleared."
                : "Created. The bank row still needs matching."
            }
            onOpen={onOpenRow}
          />
        ))
      )}
    </LogSection>
  );
}

export function ClearedEntries({ transactions, stats, loading, onOpenRow }: EntrySectionProps) {
  const [showAll, setShowAll] = useState(false);
  const cleared = transactions.filter((row) => row.qboBankRowCleared);
  const count = loading ? (stats?.clearedCount ?? CLEARED_PREVIEW) : cleared.length;
  const shown = showAll ? cleared : cleared.slice(0, CLEARED_PREVIEW);

  return (
    <LogSection title="Cleared in QuickBooks" value={count} loading={loading}>
      {count === 0 ? (
        <EmptySection>Approved rows appear here once QuickBooks confirms them.</EmptySection>
      ) : loading ? (
        <EntryRowsSkeleton count={Math.min(count, CLEARED_PREVIEW)} />
      ) : (
        shown.map((row) => <EntryRow key={row.id} transaction={row} onOpen={onOpenRow} />)
      )}
      {count > CLEARED_PREVIEW && (
        <button
          type="button"
          disabled={loading}
          aria-expanded={showAll}
          onClick={() => setShowAll((all) => !all)}
          className="w-full rounded-b-xl px-3.5 py-2 text-left text-xs font-medium text-primary transition-colors duration-150 active:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:bg-card"
        >
          {showAll ? "Show fewer" : `Show all ${count}`}
        </button>
      )}
    </LogSection>
  );
}

function EntryRow({
  transaction,
  detail,
  onOpen,
}: {
  transaction: FeedRow;
  detail?: string;
  onOpen: (transactionId: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(transaction.id)}
      className="flex w-full items-center gap-3 px-3.5 py-2 text-left text-xs transition-colors duration-150 first:rounded-t-xl last:rounded-b-xl active:bg-foreground/[0.06] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-foreground/[0.03]"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-foreground">
          {transaction.cleanMerchant}
        </span>
        <span className="block truncate text-[11px] text-muted-foreground">
          {transaction.qboEntryId}
          {detail && ` · ${detail}`}
        </span>
      </span>
      <span className="shrink-0 font-medium text-foreground tabular-nums">
        {formatSignedMoney(transaction.amount)}
      </span>
      <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
    </button>
  );
}
