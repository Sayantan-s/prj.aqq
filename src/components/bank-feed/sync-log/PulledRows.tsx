import type { Account, ClientSummary } from "@/lib/api";
import { missingRowCount } from "@/lib/bank-feed/account";
import { LogSection } from "./LogSection";
import { AccountRowsSkeleton } from "./skeletons";

/** How much of each account's review list Aqqrue has, worst first. */
export function PulledRows({
  accounts,
  stats,
  loading,
}: {
  accounts: Account[];
  stats: ClientSummary["stats"] | undefined;
  loading: boolean;
}) {
  const pulled = accounts.reduce((sum, account) => sum + account.aqqruePulledCount, 0);
  const expected = accounts.reduce((sum, account) => sum + account.qboForReviewCount, 0);
  const worstFirst = accounts.toSorted((a, b) => missingRowCount(b) - missingRowCount(a));

  return (
    <LogSection
      title="Rows pulled from QuickBooks"
      value={`${pulled} of ${expected}`}
      loading={loading}
    >
      {loading ? (
        <AccountRowsSkeleton count={stats?.accountCount} />
      ) : (
        worstFirst.map((account) => <AccountRow key={account.id} account={account} />)
      )}
    </LogSection>
  );
}

function AccountRow({ account }: { account: Account }) {
  const missing = missingRowCount(account);
  return (
    <div className="flex items-center gap-2 px-3.5 py-2 text-xs tabular-nums">
      <span className="truncate font-medium text-foreground">{account.name}</span>
      <span className="shrink-0 text-[11px] text-muted-foreground">{account.mask}</span>
      <span className="ml-auto shrink-0 text-muted-foreground">
        {missing > 0 && (
          <span className="mr-2 font-semibold text-amber-700 dark:text-amber-400">
            {missing} missing
          </span>
        )}
        {account.aqqruePulledCount} of {account.qboForReviewCount}
      </span>
    </div>
  );
}
