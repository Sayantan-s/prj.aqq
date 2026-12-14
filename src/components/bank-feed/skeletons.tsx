import type { ClientSummary } from "@/lib/api";
import { KanbanColumn } from "./KanbanBoard";
import { SkeletonBlock, SkeletonRegion, SkeletonText } from "@/components/shared/Skeleton";

/** Placeholder rows. Their only identity is their position. */
const times = (count: number) => Array.from({ length: count }, (_, index) => index);

/** After a client switch its summary is already loaded, so the board can show the right shape. */
type Stats = ClientSummary["stats"] | undefined;

export function AccountStripSkeleton({ stats }: { stats: Stats }) {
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

export function KanbanSkeleton({ stats }: { stats: Stats }) {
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
        <KanbanColumn title="P0 · Sync & QBO Faults" tone="amber" loading>
          <CardSkeletons count={cards.faults} actions />
        </KanbanColumn>
        <KanbanColumn title="P1 · Ready to Resume" tone="blue" loading>
          <CardSkeletons count={cards.replies} actions />
        </KanbanColumn>
        <KanbanColumn title="P1/P2 · Needs Judgment" tone="neutral" loading>
          <CardSkeletons count={cards.judgment} />
        </KanbanColumn>
        <KanbanColumn title="Waiting on Client" tone="muted" loading>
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
