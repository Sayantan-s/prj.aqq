import type { Correction } from "@/lib/api";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { formatDollars } from "@/lib/bank-feed/money";
import { formatFullDate } from "./format-full-date";

/** The correction as QuickBooks will record it. */
export function JournalLines({
  transaction,
  correction,
}: {
  transaction: FeedRow;
  correction: Correction;
}) {
  // Money in was credited to its category, so moving it runs the other way.
  const [debit, credit] =
    transaction.amount < 0
      ? [correction.toCategory, correction.fromCategory]
      : [correction.fromCategory, correction.toCategory];
  const amount = formatDollars(correction.amount);

  return (
    <div className="rounded-lg border border-border bg-background p-3 text-[11px]">
      <table className="w-full tabular-nums">
        <thead className="text-left text-[10px] text-muted-foreground">
          <tr>
            <th className="pb-1.5 font-medium">
              Journal entry · {formatFullDate(correction.date)}
            </th>
            <th className="w-20 pb-1.5 text-right font-medium">Debit</th>
            <th className="w-20 pb-1.5 text-right font-medium">Credit</th>
          </tr>
        </thead>
        <tbody className="text-foreground">
          <tr>
            <td className="py-0.5">{debit}</td>
            <td className="text-right">{amount}</td>
            <td className="text-right text-muted-foreground">–</td>
          </tr>
          <tr>
            <td className="py-0.5">{credit}</td>
            <td className="text-right text-muted-foreground">–</td>
            <td className="text-right">{amount}</td>
          </tr>
        </tbody>
      </table>
      {correction.memo && (
        <p className="mt-2 border-t border-border pt-2 break-words text-muted-foreground">
          {correction.memo}
        </p>
      )}
    </div>
  );
}
