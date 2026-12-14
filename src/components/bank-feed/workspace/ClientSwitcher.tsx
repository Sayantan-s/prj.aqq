"use client";

import { Building2, ChevronsUpDown } from "lucide-react";
import { useState } from "react";
import { CommandPalette } from "@/components/motion/command-palette";
import { SkeletonBlock, SkeletonText } from "@/components/shared/Skeleton";
import type { ClientSummary } from "@/lib/api";
import { ClientListSkeleton } from "./ClientListSkeleton";
import { toClientCommands } from "./client-commands";

/** Shows the open client, and finds another by name or by what it needs. Also opens with Cmd+K. */
export function ClientSwitcher({
  clients,
  activeClient,
  loading,
  onSelect,
}: {
  clients: ClientSummary[];
  activeClient: ClientSummary | undefined;
  loading: boolean;
  onSelect: (clientId: string) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label="Switch client"
        onClick={() => setOpen(true)}
        className="flex h-8 w-full min-w-0 press items-center gap-2 rounded-lg border border-border bg-card/70 px-2.5 text-xs font-semibold text-foreground transition-colors hover:border-border-strong hover:bg-card sm:w-auto sm:flex-1"
      >
        <Building2 className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate text-left">
          {activeClient?.name ?? <SkeletonText className="shimmer w-28" />}
        </span>
        <SyncProgress client={activeClient} />
        <kbd className="hidden rounded border border-border bg-background px-1 py-0.5 font-sans text-[10px] font-medium text-muted-foreground min-[1360px]:inline-block sm:max-xl:inline-block">
          ⌘K
        </kbd>
        <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
      </button>

      <CommandPalette
        items={toClientCommands(clients, activeClient?.id, onSelect)}
        loading={loading ? <ClientListSkeleton /> : undefined}
        open={open}
        onOpenChange={setOpen}
        shortcut="k"
        recent="aqqrue-client-switcher"
        placeholder="Search 12 clients by name, sync fault, match, check, or reply..."
        emptyMessage="No clients match that search."
      />
    </>
  );
}

/** How much of the client's review list has been pulled, when that isn't all of it. */
function SyncProgress({ client }: { client: ClientSummary | undefined }) {
  if (!client) return <SkeletonBlock className="shimmer h-[19px] w-14 rounded-full" />;
  const { incompleteAccountCount, pulledCount, qboForReviewCount } = client.stats;
  if (incompleteAccountCount === 0) return null;
  return (
    <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 tabular-nums dark:text-amber-300">
      {pulledCount}/{qboForReviewCount}
    </span>
  );
}
