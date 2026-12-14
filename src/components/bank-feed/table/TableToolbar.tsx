"use client";

import { ArrowRight, Search } from "lucide-react";
import { type ButtonState, StatefulButton } from "@/components/motion/button/stateful";
import { Input } from "@/components/motion/input";
import { RefreshButton } from "@/components/motion/refresh-button";
import { Tabs, TabsList, TabsTrigger } from "@/components/motion/tabs";
import { CountSlot } from "@/components/shared/Skeleton";
import type { Account } from "@/lib/api";
import { missingRowCount } from "@/lib/bank-feed/account";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { useBankFeedActions } from "../bank-feed-actions";
import { TABLE_TABS, type TableTab } from "./table-tabs";

const MAX_SEARCH_LENGTH = 100;

interface TableToolbarProps {
  loading: boolean;
  tab: TableTab;
  onTabChange: (tab: TableTab) => void;
  query: string;
  onQueryChange: (query: string) => void;
  rows: FeedRow[];
  /** The account the feed is filtered to, when its last pull was incomplete. */
  incompleteAccount: Account | undefined;
  selectedIds: string[];
  batchState: ButtonState;
}

export function TableToolbar({
  loading,
  tab,
  onTabChange,
  query,
  onQueryChange,
  rows,
  incompleteAccount,
  selectedIds,
  batchState,
}: TableToolbarProps) {
  const { approveBatch } = useBankFeedActions();
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
      <Tabs value={tab} onValueChange={(value) => onTabChange(value as TableTab)} variant="pill">
        <TabsList>
          {TABLE_TABS.map(({ id, label, includes }) => (
            <TabsTrigger key={id} className="h-7 rounded-md px-2.5 py-0 text-xs" value={id}>
              {label} <CountSlot value={rows.filter(includes).length} loading={loading} />
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="text"
          value={query}
          onChange={onQueryChange}
          maxLength={MAX_SEARCH_LENGTH}
          placeholder="Search merchant, bank text..."
          aria-label="Search transactions"
          leftIcon={<Search className="size-3.5" />}
          classNames={{
            root: "w-56",
            field: "h-8 rounded-lg bg-card/60",
            input: "text-xs pl-8",
            leftIcon: "left-2.5",
          }}
        />

        {incompleteAccount && (
          <PullMissingButton key={incompleteAccount.id} account={incompleteAccount} />
        )}

        <StatefulButton
          state={batchState}
          size="sm"
          variant="primary"
          disabled={selectedIds.length === 0 && batchState === "idle"}
          loadingText="Syncing QBO"
          successText="Synced"
          icon={<ArrowRight className="size-3.5" />}
          onClick={() => void approveBatch(selectedIds)}
          className="h-8 w-[172px] rounded-lg"
        >
          Approve {selectedIds.length} Selected
        </StatefulButton>
      </div>
    </div>
  );
}

function PullMissingButton({ account }: { account: Account }) {
  const { pullAccount } = useBankFeedActions();
  const { aqqruePulledCount: pulled, qboForReviewCount: expected } = account;
  const missing = Math.max(1, missingRowCount(account));

  return (
    <RefreshButton
      onRefresh={() => pullAccount(account.id)}
      labels={{
        refresh: `Sync ${missing} Missing (${pulled}/${expected})`,
        refreshing: `Pulling ${missing}...`,
        updated: `${expected}/${expected} Synced`,
      }}
      className="h-8 min-w-[176px] justify-center rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700"
    />
  );
}
