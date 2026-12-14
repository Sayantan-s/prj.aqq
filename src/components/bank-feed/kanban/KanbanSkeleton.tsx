import { SkeletonBlock, SkeletonRegion, SkeletonText, times } from "@/components/shared/Skeleton";
import type { ClientSummary } from "@/lib/api";
import { KanbanColumn, KanbanColumnId } from "./KanbanColumn";

/** After a client switch its summary is already loaded, so the board can show the right shape. */
export function KanbanSkeleton({ stats }: { stats?: ClientSummary["stats"] }) {
  const waiting = stats?.waitingCount ?? 0;
  const cards = {
    faults: stats ? stats.incompleteAccountCount + stats.qboFaultCount : 3,
    replies: stats?.unreadReplyCount ?? 0,
    judgment: stats
      ? stats.matchChoiceCount + stats.needsInputCount - waiting + stats.correctionDraftCount
      : 3,
  };

  return (
    <div className="flex flex-col gap-4 pb-16">
      <SkeletonRegion
        label="Loading the bank feed"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/80 px-4 py-3"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <SkeletonBlock className="size-8" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <SkeletonText className="w-64 text-xs" />
              <SkeletonBlock className="h-[22px] w-[104px] rounded-full" />
            </div>
            <div className="text-[11px] max-sm:h-[3lh]">
              <SkeletonText className="w-[560px] max-w-full" />
              <SkeletonText className="w-3/4 sm:hidden" />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SkeletonBlock className="h-8 w-[186px]" />
          <SkeletonBlock className="h-8 w-[88px]" />
          <SkeletonBlock className="h-8 w-[168px]" />
        </div>
      </SkeletonRegion>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
        <KanbanColumn id={KanbanColumnId.Faults} loading>
          <CardSkeletons count={cards.faults} actions />
        </KanbanColumn>
        <KanbanColumn id={KanbanColumnId.Resumable} loading>
          <CardSkeletons count={cards.replies} actions />
        </KanbanColumn>
        <KanbanColumn id={KanbanColumnId.Judgment} loading>
          <CardSkeletons count={cards.judgment} />
        </KanbanColumn>
        <KanbanColumn id={KanbanColumnId.Waiting} loading>
          <CardSkeletons count={waiting} actions />
        </KanbanColumn>
      </div>
    </div>
  );
}

function CardSkeletons({ count, actions = false }: { count: number; actions?: boolean }) {
  return count === 0 ? (
    <SkeletonRegion
      label="Loading"
      className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border/80 p-5 text-[11px] leading-relaxed"
    >
      <SkeletonText className="w-48 max-w-full" />
      <SkeletonText className="w-28 max-w-full" />
    </SkeletonRegion>
  ) : (
    // More than fit in the column would only add a scrollbar.
    times(Math.min(count, 3)).map((card) => (
      <SkeletonRegion
        key={card}
        label="Loading row"
        className="flex shrink-0 flex-col gap-2.5 rounded-xl border border-border bg-background p-3.5"
      >
        <div className="flex items-center justify-between gap-2">
          <SkeletonBlock className="h-6 w-28 rounded-full" />
          <SkeletonText className="w-16 text-xs" />
        </div>
        <div>
          <SkeletonText className="w-40 text-xs" />
          <div className="mt-1 text-[11px] leading-relaxed">
            <SkeletonText />
            <SkeletonText className="w-3/4" />
          </div>
        </div>
        {actions ? (
          <div className="flex items-center justify-between gap-2 pt-1">
            <SkeletonBlock className="h-7 w-32" />
            <SkeletonBlock className="h-7 w-16" />
          </div>
        ) : (
          <SkeletonText className="w-28 text-[11px]" />
        )}
      </SkeletonRegion>
    ))
  );
}
