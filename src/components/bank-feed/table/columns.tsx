"use client";

import type { TableColumn } from "@/components/motion/table";
import { SkeletonBlock, SkeletonText } from "@/components/shared/Skeleton";
import type { Account } from "@/lib/api";
import { accountLabel } from "@/lib/bank-feed/account";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { formatSignedMoney } from "@/lib/bank-feed/money";
import { ProposalCell, ReadinessCell, SelectAllCell, SelectCell, type TickRows } from "./cells";
import { MerchantCell } from "./MerchantCell";

interface ColumnOptions {
  accounts: Account[];
  /** The rows in view, which "select all" applies to. */
  visibleRows: FeedRow[];
  selectedTransactionId: string | null;
  newRowIds: ReadonlySet<string>;
  justArrivedRowIds: ReadonlySet<string>;
  onTick: TickRows;
}

export function createColumns({
  accounts,
  visibleRows,
  selectedTransactionId,
  newRowIds,
  justArrivedRowIds,
  onTick,
}: ColumnOptions): TableColumn<FeedRow>[] {
  return [
    {
      key: "select",
      skeleton: <SkeletonBlock className="mx-auto size-5 rounded-md" />,
      width: "56px",
      align: "center",
      header: <SelectAllCell rows={visibleRows} onTick={onTick} />,
      cell: (row) => <SelectCell transaction={row} onTick={onTick} />,
    },
    {
      key: "date",
      skeleton: <SkeletonText className="w-[68px] text-[11px]" />,
      header: "Date",
      width: "116px",
      sortable: true,
      sortValue: (row) => row.date,
      cell: (row) => (
        <span className="font-mono text-[11px] text-muted-foreground">{row.date}</span>
      ),
    },
    {
      key: "merchant",
      skeleton: (
        <div className="leading-tight">
          <SkeletonText className="w-32 text-xs" />
          <SkeletonText className="mt-0.5 w-52 max-w-full text-[10px]" />
        </div>
      ),
      header: "Merchant / Bank Feed",
      width: "330px",
      sortable: true,
      sortValue: (row) => row.cleanMerchant.toLowerCase(),
      cell: (row) => (
        <MerchantCell
          transaction={row}
          selected={selectedTransactionId === row.id}
          isNew={newRowIds.has(row.id)}
          justArrived={justArrivedRowIds.has(row.id)}
        />
      ),
    },
    {
      key: "account",
      skeleton: <SkeletonText className="w-24 text-[11px]" />,
      header: "Account",
      width: "160px",
      sortable: true,
      sortValue: (row) => accountLabel(accounts, row.accountId),
      cell: (row) => (
        <span className="text-[11px] text-muted-foreground">
          {accountLabel(accounts, row.accountId)}
        </span>
      ),
    },
    {
      key: "amount",
      skeleton: <SkeletonText className="ml-auto w-14 text-xs" />,
      header: "Amount",
      width: "120px",
      align: "right",
      sortable: true,
      sortValue: (row) => row.amount,
      cell: (row) => (
        <span className="text-xs font-semibold text-foreground tabular-nums">
          {formatSignedMoney(row.amount)}
        </span>
      ),
    },
    {
      key: "proposal",
      skeleton: (
        <div className="flex items-center gap-1.5 text-xs">
          <SkeletonText className="w-28" />
          <SkeletonBlock className="h-[19px] w-9 rounded-full" />
        </div>
      ),
      header: "Proposal & Confidence",
      width: "240px",
      sortable: true,
      sortValue: (row) => row.aiConfidence,
      cell: (row) => <ProposalCell transaction={row} />,
    },
    {
      key: "readiness",
      skeleton: <SkeletonBlock className="ml-auto h-6 w-24 rounded-full" />,
      header: "Readiness / QBO",
      width: "184px",
      align: "right",
      sortable: true,
      sortValue: (row) => row.readiness,
      cell: (row) => <ReadinessCell transaction={row} />,
    },
  ];
}
