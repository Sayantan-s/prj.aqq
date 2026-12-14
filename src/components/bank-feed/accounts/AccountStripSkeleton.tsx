import { SkeletonBlock, SkeletonRegion, SkeletonText, times } from "@/components/shared/Skeleton";
import type { ClientSummary } from "@/lib/api";

/** After a client switch its summary is already loaded, so the strip can show the right shape. */
export function AccountStripSkeleton({ stats }: { stats?: ClientSummary["stats"] }) {
  const accounts = stats?.accountCount ?? 4;
  const incomplete = stats?.incompleteAccountCount ?? 3;

  return (
    <SkeletonRegion label="Loading accounts" className="flex flex-col gap-2">
      <div className="flex h-6 items-center px-0.5 text-[11px]">
        <SkeletonText className="w-44" />
      </div>
      <div className="flex gap-3">
        {times(Math.min(accounts, 5)).map((card) => (
          <div
            key={card}
            className="flex min-h-[146px] w-[320px] shrink-0 flex-col justify-between gap-2.5 rounded-xl border border-border bg-card/70 p-3.5 sm:w-[376px]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <SkeletonBlock className="size-8" />
                <div>
                  <SkeletonText className="w-28 text-xs" />
                  <SkeletonText className="mt-0.5 w-24 text-[11px]" />
                </div>
              </div>
              <SkeletonBlock className="h-6 w-24 rounded-full" />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border/60 bg-background/70 px-2.5 py-1.5">
              <SkeletonText className="w-32 text-xs" />
              <SkeletonText className="w-14 text-[10px]" />
            </div>
            {card < incomplete ? (
              <div className="flex items-center justify-between gap-2">
                <SkeletonText className="w-40 text-[11px]" />
                <SkeletonBlock className="h-7 w-[150px] rounded-full" />
              </div>
            ) : (
              <SkeletonText className="w-24 text-[11px]" />
            )}
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
}
