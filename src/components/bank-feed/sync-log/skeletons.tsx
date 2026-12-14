import { SkeletonBlock, SkeletonText, times } from "@/components/shared/Skeleton";

export function AccountRowsSkeleton({ count = 7 }: { count?: number }) {
  return times(count).map((row) => (
    <div key={row} className="flex items-center justify-between px-3.5 py-2 text-xs">
      <SkeletonText className="w-36" />
      <SkeletonText className="w-14" />
    </div>
  ));
}

export function EntryRowsSkeleton({ count }: { count: number }) {
  return times(count).map((row) => (
    <div key={row} className="flex items-center justify-between px-3.5 py-2 text-xs">
      <div>
        <SkeletonText className="w-28" />
        <SkeletonText className="w-48 text-[11px]" />
      </div>
      <SkeletonText className="w-20" />
    </div>
  ));
}

export function LogEntriesSkeleton() {
  return times(4).map((entry) => (
    <div key={entry} className="flex items-start gap-2.5 px-3.5 py-2.5 text-xs">
      <SkeletonBlock className="mt-px size-3.5 rounded-full" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <SkeletonText className="w-48" />
          <SkeletonText className="w-12 text-[10px]" />
        </div>
        <div className="mt-0.5 text-[11px] leading-relaxed">
          <SkeletonText />
          <SkeletonText className="w-2/3" />
        </div>
      </div>
    </div>
  ));
}
