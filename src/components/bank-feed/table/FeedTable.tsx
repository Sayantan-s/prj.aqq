"use client";

import type { ButtonState } from "@/components/motion/button/stateful";
import { Table } from "@/components/motion/table";
import type { Account } from "@/lib/api";
import { isIncomplete } from "@/lib/bank-feed/account";
import { Readiness } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { isSelectedForBulk } from "@/lib/bank-feed/row-rules";
import { cn } from "@/lib/utils";
import { useBankFeedActions } from "../bank-feed-actions";
import type { TickRows } from "./cells";
import { createColumns } from "./columns";
import { filterRows, type TableTab } from "./table-tabs";
import { TableToolbar } from "./TableToolbar";
import { useViewportHeight } from "./use-viewport-height";

interface FeedTableProps {
  /** The rows are on their way. The search and filter stay as they were. */
  loading: boolean;
  tab: TableTab;
  onTabChange: (tab: TableTab) => void;
  query: string;
  onQueryChange: (query: string) => void;
  accounts: Account[];
  selectedAccountId: string;
  transactions: FeedRow[];
  selectedTransactionId: string | null;
  newRowIds: ReadonlySet<string>;
  justArrivedRowIds: ReadonlySet<string>;
  batchState: ButtonState;
  onTick: TickRows;
}

export function FeedTable({
  loading,
  tab,
  onTabChange,
  query,
  onQueryChange,
  accounts,
  selectedAccountId,
  transactions,
  selectedTransactionId,
  newRowIds,
  justArrivedRowIds,
  batchState,
  onTick,
}: FeedTableProps) {
  const { openTransaction } = useBankFeedActions();
  const viewport = useViewportHeight();

  const visibleRows = filterRows(transactions, tab, query);
  const selectedIds = transactions.filter(isSelectedForBulk).map((row) => row.id);
  const columns = createColumns({
    accounts,
    visibleRows,
    selectedTransactionId,
    newRowIds,
    justArrivedRowIds,
    onTick,
  });

  const rowClassName = (row: FeedRow) => {
    if (selectedTransactionId === row.id) return "bg-primary/[0.06] hover:bg-primary/[0.08]";
    if (row.readiness === Readiness.MatchPending) {
      return "bg-amber-50/50 hover:bg-amber-50 dark:bg-amber-950/20";
    }
    return newRowIds.has(row.id)
      ? "bg-emerald-500/[0.06] duration-300 ease-(--ease-out) hover:bg-emerald-500/[0.09] dark:bg-emerald-500/[0.1]"
      : "duration-300 ease-(--ease-out)";
  };

  return (
    <div className="flex min-h-[380px] flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xs max-md:h-[68vh]">
      <TableToolbar
        loading={loading}
        tab={tab}
        onTabChange={onTabChange}
        query={query}
        onQueryChange={onQueryChange}
        rows={transactions}
        incompleteAccount={accounts.find((a) => a.id === selectedAccountId && isIncomplete(a))}
        selectedIds={selectedIds}
        batchState={batchState}
      />

      <div
        ref={viewport.ref}
        aria-busy={loading}
        className={cn("min-h-0 flex-1", loading && "shimmer")}
      >
        <Table
          data={visibleRows}
          loading={loading}
          columns={columns}
          getRowId={(row) => row.id}
          rowHeight={56}
          height={viewport.height}
          overscan={10}
          resizable
          onRowClick={(row) => openTransaction(row.id)}
          getRowClassName={rowClassName}
          className="border-0 text-xs"
          emptyState={
            <span className="text-xs text-muted-foreground">
              No transactions match this filter.
            </span>
          }
        />
      </div>

      <div className="flex shrink-0 items-center justify-between border-t border-border bg-card/40 px-4 py-2 text-[11px] text-muted-foreground">
        <span className={cn(loading && "invisible")}>
          Showing {visibleRows.length} of {transactions.length} rows · Click column headers to sort
          or drag edges to resize
        </span>
        <span className={cn("tabular-nums", loading && "invisible")}>
          {selectedIds.length} ready selected for QBO
        </span>
      </div>
    </div>
  );
}
