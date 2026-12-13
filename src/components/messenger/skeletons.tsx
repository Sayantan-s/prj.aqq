import { SkeletonBlock, SkeletonRegion, SkeletonText } from "@/components/bank-feed/Skeleton";
import { cn } from "@/lib/utils";

export function InboxSkeleton() {
  return (
    <SkeletonRegion
      label="Loading conversations"
      className="min-h-0 flex-1 divide-y divide-border/70"
    >
      {[40, 32, 48, 36, 44, 32].map((name, row) => (
        <div key={row} className="flex items-start gap-3 px-4 py-3">
          <SkeletonBlock className="size-9 rounded-full" />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2 text-[13px]">
              <SkeletonText className={cn(name > 40 ? "w-44" : name > 32 ? "w-36" : "w-28")} />
              <SkeletonText className="w-10 text-[11px]" />
            </div>
            <SkeletonText className="mt-0.5 w-40 text-[11px]" />
            <div className="mt-1 flex h-[18px] items-center text-xs">
              <SkeletonText className="w-full" />
            </div>
          </div>
        </div>
      ))}
    </SkeletonRegion>
  );
}

/** A chat opened before its history is here. Bubbles alternate like a real exchange. */
export function MessagesSkeleton() {
  return (
    <SkeletonRegion label="Loading messages" className="min-h-0 flex-1 px-4 py-4">
      <SkeletonBlock className="mx-auto my-2 h-6 w-14 rounded-full" />
      <SkeletonBlock className="mt-3 ml-auto h-[60px] w-[72%] rounded-2xl" />
      <div className="mt-6 flex items-start gap-2">
        <SkeletonBlock className="size-7 rounded-full" />
        <SkeletonBlock className="h-10 w-[58%] rounded-2xl" />
      </div>
    </SkeletonRegion>
  );
}

/** A chat restored from the URL before we know what it is about. */
export function ThreadSkeleton() {
  return (
    <>
      <div className="shrink-0 border-b border-border bg-card/60 px-4 py-2.5">
        <SkeletonText className="w-40 text-xs" />
        <SkeletonText className="mt-0.5 w-28 text-[11px]" />
      </div>
      <MessagesSkeleton />
      <div className="shrink-0 border-t border-border p-3">
        <SkeletonBlock className="h-[46px] w-full rounded-xl" />
      </div>
    </>
  );
}
