import { CreditCard, Landmark } from "lucide-react";
import { AnimatedBadge } from "@/components/motion/animated-badge";
import { RelativeTime } from "@/components/shared/RelativeTime";
import type { Account } from "@/lib/api";
import { isIncomplete } from "@/lib/bank-feed/account";
import { AccountType, SyncStatus } from "@/lib/bank-feed/enums";
import { cn } from "@/lib/utils";

const ICON_TONES = {
  incomplete: {
    idle: "border-amber-300/80 bg-amber-100/80 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    selected:
      "border-amber-500/40 bg-gradient-to-br from-amber-500/25 to-amber-500/10 text-amber-800 dark:text-amber-200",
    dot: "bg-amber-500",
  },
  synced: {
    idle: "border-border bg-background text-muted-foreground",
    selected: "border-primary/40 bg-gradient-to-br from-primary/25 to-primary/10 text-primary",
    dot: "bg-primary",
  },
};

export function AccountCardHeader({ account, selected }: { account: Account; selected: boolean }) {
  const Icon = account.type === AccountType.Checking ? Landmark : CreditCard;
  const tone = isIncomplete(account) ? ICON_TONES.incomplete : ICON_TONES.synced;

  return (
    <div className="pointer-events-none relative z-10 flex w-full items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-lg border text-xs transition-colors duration-200",
            selected ? tone.selected : tone.idle,
          )}
        >
          <Icon className="size-3.5" />
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            {selected && (
              <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", tone.dot)} />
            )}
            <span className="truncate text-xs font-semibold text-foreground">{account.name}</span>
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="font-mono">{account.mask}</span>
            <span>·</span>
            <span className="truncate">
              <RelativeTime value={account.lastCheckedAt} />
            </span>
          </div>
        </div>
      </div>

      <SyncBadge account={account} />
    </div>
  );
}

function SyncBadge({ account }: { account: Account }) {
  switch (account.syncStatus) {
    case SyncStatus.IncompletePull:
      return (
        <AnimatedBadge status="warning" size="sm">
          {account.aqqruePulledCount}/{account.qboForReviewCount} Pulled
        </AnimatedBadge>
      );
    case SyncStatus.NoNewRows:
      return (
        <AnimatedBadge status="neutral" size="sm">
          No new rows
        </AnimatedBadge>
      );
    case SyncStatus.Synced:
      return (
        <AnimatedBadge status="success" size="sm">
          In sync
        </AnimatedBadge>
      );
  }
}
