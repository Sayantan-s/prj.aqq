import { cn } from "@/lib/utils";

/**
 * A loading region. One highlight sweeps across everything inside it, so the bars read as a single
 * surface. The bars themselves are hidden from screen readers, which hear `label` instead.
 */
export function SkeletonRegion({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div aria-busy="true" className={cn("shimmer", className)}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="contents">
        {children}
      </div>
    </div>
  );
}

/** One line of text. Pass the real text's size classes: it takes up that line's full height. */
export function SkeletonText({ className, bar }: { className?: string; bar?: string }) {
  return (
    <span className={cn("flex h-[1lh] items-center", className)}>
      <span className={cn("h-[0.75em] w-full rounded-[4px] bg-foreground/[0.09]", bar)} />
    </span>
  );
}

/** A solid shape: a button, badge, avatar or field. Give it the real one's size and radius. */
export function SkeletonBlock({ className }: { className?: string }) {
  return <span className={cn("block shrink-0 rounded-lg bg-foreground/[0.07]", className)} />;
}

/** A count after a label, such as a tab's. Its width is fixed, so new numbers move nothing. */
export function CountSlot({ value, loading = false }: { value: number; loading?: boolean }) {
  return (
    <span className="ml-1 inline-flex h-[1lh] w-[4.5ch] items-center tabular-nums">
      {loading ? (
        <span
          aria-hidden="true"
          className="h-[0.75em] w-[3.5ch] rounded-[4px] bg-current opacity-15"
        />
      ) : (
        `(${value})`
      )}
    </span>
  );
}

/** Placeholder rows. Their only identity is their position. */
export const times = (count: number) => Array.from({ length: count }, (_, index) => index);
