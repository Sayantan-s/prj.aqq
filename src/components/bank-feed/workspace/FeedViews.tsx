"use client";

import type { ButtonState } from "@/components/motion/button/stateful";
import type { ClientSummary } from "@/lib/api";
import { ViewMode } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import type { Place } from "@/lib/bank-feed/place";
import { AccountStrip } from "../accounts/AccountStrip";
import { AccountStripSkeleton } from "../accounts/AccountStripSkeleton";
import type { BankFeed } from "../data/use-bank-feed";
import { KanbanBoard } from "../kanban/KanbanBoard";
import { KanbanSkeleton } from "../kanban/KanbanSkeleton";
import { FeedTable } from "../table/FeedTable";
import type { useTableView } from "./use-table-view";

interface FeedViewsProps {
  feed: BankFeed;
  client: ClientSummary | undefined;
  place: Place;
  /** The feed's rows in the selected account. */
  rows: FeedRow[];
  selectedTransactionId: string | null;
  batchState: ButtonState;
  table: ReturnType<typeof useTableView>;
  /** Changes when the demo is reset, to start the views again. */
  demoRun: number;
  onSelectAccount: (accountId: string) => void;
}

/** The accounts, above the board or the table. */
export function FeedViews({
  feed,
  client,
  place,
  rows,
  selectedTransactionId,
  batchState,
  table,
  demoRun,
  onSelectAccount,
}: FeedViewsProps) {
  const isLoading = !client || feed.isPending;
  // A question left open must not be answered for another client.
  const viewKey = `${place.client}:${demoRun}`;
  const shared = {
    accounts: feed.accounts,
    selectedAccountId: place.account,
    transactions: rows,
    selectedTransactionId,
    batchState,
  };

  return (
    <>
      <div className="shrink-0">
        {isLoading ? (
          <AccountStripSkeleton stats={client?.stats} />
        ) : (
          <AccountStrip
            key={viewKey}
            accounts={feed.accounts}
            selectedAccountId={place.account}
            onSelectAccount={onSelectAccount}
          />
        )}
      </div>

      {place.view === ViewMode.Table ? (
        <FeedTable
          key={table.run}
          {...shared}
          loading={isLoading}
          tab={table.tab}
          onTabChange={table.setTab}
          query={table.query}
          onQueryChange={table.setQuery}
          newRowIds={feed.newRowIds}
          justArrivedRowIds={feed.justArrivedRowIds}
          onTick={feed.tick}
        />
      ) : isLoading ? (
        <KanbanSkeleton stats={client?.stats} />
      ) : (
        <KanbanBoard key={viewKey} {...shared} clientName={client.name} />
      )}
    </>
  );
}
