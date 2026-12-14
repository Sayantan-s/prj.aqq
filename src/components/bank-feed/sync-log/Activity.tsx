import { AlertTriangle, CheckCircle2, Clock, type LucideIcon, UserRound } from "lucide-react";
import { RelativeTime } from "@/components/shared/RelativeTime";
import type { SyncLog } from "@/lib/api";
import { LogActor } from "@/lib/bank-feed/enums";
import { cn } from "@/lib/utils";
import { EmptySection, LogSection } from "./LogSection";
import { LogEntriesSkeleton } from "./skeletons";

const ACTORS: Record<LogActor, { Icon: LucideIcon; label: string; className: string }> = {
  [LogActor.Fault]: { Icon: AlertTriangle, label: "Problem", className: "text-amber-600" },
  [LogActor.QboApi]: { Icon: CheckCircle2, label: "QuickBooks", className: "text-primary" },
  [LogActor.Accountant]: {
    Icon: UserRound,
    label: "Accountant or client",
    className: "text-foreground",
  },
  [LogActor.AqqrueSync]: { Icon: Clock, label: "Aqqrue", className: "text-muted-foreground" },
};

export function Activity({ logs, loading }: { logs: SyncLog[]; loading: boolean }) {
  return (
    <LogSection title="Activity" loading={loading}>
      {loading && <LogEntriesSkeleton />}
      {!loading && logs.length === 0 && (
        <EmptySection>Nothing yet. Pulls, approvals and undos are recorded here.</EmptySection>
      )}
      {logs.map((log) => (
        <LogEntry key={log.id} log={log} />
      ))}
    </LogSection>
  );
}

function LogEntry({ log }: { log: SyncLog }) {
  const { Icon, label, className } = ACTORS[log.actor];
  return (
    <div className="flex items-start gap-2.5 px-3.5 py-2.5 text-xs">
      <Icon aria-hidden className={cn("mt-px size-3.5 shrink-0", className)} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className="min-w-0 font-semibold text-pretty break-words text-foreground">
            <span className="sr-only">{label}: </span>
            {log.title}
          </p>
          <span
            title={new Date(log.timestamp).toLocaleString()}
            className="shrink-0 text-[10px] text-muted-foreground tabular-nums"
          >
            <RelativeTime value={log.timestamp} />
          </span>
        </div>
        <p className="mt-0.5 text-[11px] leading-relaxed break-words text-muted-foreground">
          {log.detail}
        </p>
      </div>
    </div>
  );
}
