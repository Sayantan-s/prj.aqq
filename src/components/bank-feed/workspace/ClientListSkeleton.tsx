import { SkeletonBlock, SkeletonRegion, SkeletonText, times } from "@/components/shared/Skeleton";

/** Rows and group labels at the palette's own sizes. */
export function ClientListSkeleton() {
  return (
    <SkeletonRegion label="Loading clients" className="py-2">
      {[5, 3].map((rows) => (
        <div key={rows} className="mb-2">
          <div className="px-2 pt-1.5 pb-1 text-xs">
            <SkeletonText className="w-40" />
          </div>
          {times(rows).map((row) => (
            <div key={row} className="flex h-9 items-center gap-3 px-2 text-sm">
              <SkeletonBlock className="size-4 rounded" />
              <SkeletonText className="w-44" />
              <SkeletonBlock className="ml-auto h-5 w-24 rounded-full" />
            </div>
          ))}
        </div>
      ))}
    </SkeletonRegion>
  );
}
