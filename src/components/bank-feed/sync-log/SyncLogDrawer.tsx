"use client";

import { Database } from "lucide-react";
import { Drawer } from "@/components/motion/drawer";
import { CloseButton } from "@/components/shared/CloseButton";
import type { Account, ClientSummary, SyncLog } from "@/lib/api";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { Activity } from "./Activity";
import { ClearedEntries, StuckEntries } from "./EntrySections";
import { PulledRows } from "./PulledRows";

interface SyncLogDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Opens the row in the inspector, where it can be finished or undone. */
  onOpenRow: (transactionId: string) => void;
  client: ClientSummary | undefined;
  accounts: Account[];
  transactions: FeedRow[];
  logs: SyncLog[];
  loading: boolean;
  logsLoading: boolean;
}

export function SyncLogDrawer({
  open,
  onOpenChange,
  onOpenRow,
  client,
  accounts,
  transactions,
  logs,
  loading,
  logsLoading,
}: SyncLogDrawerProps) {
  const stats = client?.stats;
  const entries = { transactions, stats, loading, onOpenRow };

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      side="right"
      ariaLabel="QuickBooks sync log"
      className="w-full max-w-[540px] overflow-hidden p-0"
    >
      <div className="flex h-full flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-border bg-card/60 px-6 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <Database className="size-4 shrink-0 text-primary" />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-foreground">QuickBooks Sync Log</h2>
              <p className="h-[1lh] truncate text-[11px] text-muted-foreground">
                {client?.name ?? ""}
              </p>
            </div>
          </div>
          <CloseButton
            label="Close sync log"
            onClose={() => onOpenChange(false)}
            className="shrink-0"
          />
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5" data-drawer-no-drag>
          <StuckEntries {...entries} />
          <PulledRows accounts={accounts} stats={stats} loading={loading} />
          <ClearedEntries {...entries} />
          <Activity logs={logs} loading={logsLoading} />
        </div>
      </div>
    </Drawer>
  );
}
