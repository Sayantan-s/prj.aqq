import { SkeletonBlock, SkeletonRegion, SkeletonText, times } from "@/components/shared/Skeleton";

/** Opening a row from another client's chat shows this until that client's feed arrives. */
export function InspectorSkeleton() {
  return (
    <SkeletonRegion label="Loading transaction" className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-border bg-card/60 px-6 py-4">
        <div>
          <div className="flex items-center gap-2">
            <SkeletonText className="w-32 text-base" />
            <SkeletonBlock className="h-[22px] w-40 rounded-md" />
          </div>
          <SkeletonText className="mt-0.5 w-72 max-w-full text-[11px]" />
        </div>
        {/* Clear of the close button, which stays usable. */}
        <div className="mr-11 flex flex-col items-end">
          <SkeletonText className="w-20 text-lg" />
          <SkeletonText className="h-6 w-20 text-[10px]" />
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-hidden px-6 py-5">
        <div className="rounded-xl border border-primary/25 bg-gradient-to-br from-primary/[0.16] via-info/[0.07] to-background p-4 shadow-[0_6px_20px_-10px] shadow-primary/35">
          <div className="flex h-6 items-center justify-between text-[11px]">
            <SkeletonText className="w-40" />
            <SkeletonText className="w-24" />
          </div>
          <div className="mt-2.5 text-sm leading-relaxed">
            <SkeletonText />
            <SkeletonText className="w-1/2" />
          </div>
        </div>

        {/* Rows are opened across clients to review a reply, so expect one. */}
        <div className="space-y-2.5 rounded-xl border border-border p-4">
          <div className="flex items-center justify-between">
            <SkeletonBlock className="h-6 w-56 rounded-full" />
            <SkeletonText className="w-14 text-[11px]" />
          </div>
          <div className="text-[11px]">
            <SkeletonText />
            <SkeletonText className="w-1/4" />
          </div>
          <div className="rounded-lg border border-border p-2.5">
            <SkeletonText className="w-28 text-[10px]" />
            <SkeletonText className="mt-0.5 w-64 text-xs" />
          </div>
          <div className="px-2.5 py-1.5 text-[11px]">
            <SkeletonText className="w-72 max-w-full" />
          </div>
        </div>

        <div>
          <SkeletonText className="w-20 text-[11px]" />
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {times(3).map((action) => (
              <SkeletonBlock key={action} className="h-[34px]" />
            ))}
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-border bg-card/40 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FieldSkeleton />
            <FieldSkeleton />
          </div>
          <FieldSkeleton />
          <div className="flex items-center justify-between text-sm">
            <SkeletonText className="w-64" />
            <SkeletonText className="w-20 text-[11px]" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-dashed border-border px-3.5 py-2.5">
          <SkeletonText className="w-40 text-xs" />
          <SkeletonBlock className="h-7 w-24" />
        </div>
      </div>

      <div className="border-t border-border bg-card/80 px-6 py-4">
        <SkeletonText className="w-72 text-xs" />
        <div className="mt-0.5 text-[11px] leading-relaxed">
          <SkeletonText />
          <SkeletonText className="w-1/4" />
        </div>
        <div className="mt-3 flex justify-end">
          <SkeletonBlock className="h-10 w-full sm:w-[247px]" />
        </div>
      </div>
    </SkeletonRegion>
  );
}

function FieldSkeleton() {
  return (
    <div>
      <SkeletonText className="w-28 text-[11px]" />
      <SkeletonBlock className="mt-1 h-9" />
    </div>
  );
}
