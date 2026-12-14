import { SkeletonText } from "@/components/shared/Skeleton";
import { cn } from "@/lib/utils";

export function LogSection({
  title,
  value,
  loading,
  tone = "neutral",
  children,
}: {
  title: string;
  value?: React.ReactNode;
  loading: boolean;
  tone?: "neutral" | "amber";
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex h-[1lh] items-center justify-between gap-3 text-xs">
        <h3 className="font-semibold text-foreground">{title}</h3>
        <span className="text-muted-foreground tabular-nums">
          {loading ? value !== undefined && <SkeletonText className="w-12" /> : value}
        </span>
      </div>
      <div
        aria-busy={loading}
        className={cn(
          "mt-2 divide-y rounded-xl border",
          tone === "amber"
            ? "divide-amber-300/60 border-amber-300 bg-amber-50/60 dark:divide-amber-900 dark:border-amber-900 dark:bg-amber-950/20"
            : "divide-border border-border bg-background",
          loading && "shimmer",
        )}
      >
        {children}
      </div>
    </section>
  );
}

export function EmptySection({ children }: { children: React.ReactNode }) {
  return <p className="px-3.5 py-3 text-[11px] text-muted-foreground">{children}</p>;
}
