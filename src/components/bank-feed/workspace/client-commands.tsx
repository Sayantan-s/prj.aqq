import { AlertTriangle, CheckCircle2, type LucideIcon, MessageSquare } from "lucide-react";
import type { CommandItem } from "@/components/motion/command-palette";
import type { ClientSummary } from "@/lib/api";
import { cn } from "@/lib/utils";

interface Urgency {
  rank: number;
  group: string;
  Icon: LucideIcon;
  pillClassName: string;
}

const FAULT: Urgency = {
  rank: 0,
  group: "P0 · Sync & QBO Check Faults",
  Icon: AlertTriangle,
  pillClassName: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
};
const REVIEW: Urgency = {
  rank: 1,
  group: "P1 · Client Replies & Review",
  Icon: MessageSquare,
  pillClassName: "bg-sky-500/15 text-sky-800 dark:text-sky-300",
};
const HEALTHY: Urgency = {
  rank: 2,
  group: "Healthy · Routine Feeds",
  Icon: CheckCircle2,
  pillClassName: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
};

function urgencyOf({ stats }: ClientSummary) {
  if (stats.incompleteAccountCount > 0 || stats.qboFaultCount > 0) return FAULT;
  const needsReview =
    stats.unreadReplyCount > 0 || stats.needsInputCount > 0 || stats.matchChoiceCount > 0;
  return needsReview ? REVIEW : HEALTHY;
}

/** What the client needs: the short form for its badge, and the words that find it by search. */
const needsOf = ({ stats }: ClientSummary) =>
  [
    {
      applies: stats.incompleteAccountCount > 0,
      pill: `${stats.pulledCount}/${stats.qboForReviewCount} sync`,
      keywords: "sync fault incomplete pull",
    },
    {
      applies: stats.qboFaultCount > 0,
      pill: "Check",
      keywords: "approve check qbo fault",
    },
    {
      applies: stats.matchChoiceCount > 0,
      pill: "Match",
      keywords: "choose match",
    },
    {
      applies: stats.unreadReplyCount > 0,
      pill: `${stats.unreadReplyCount} reply`,
      keywords: "client reply unread",
    },
  ].filter(({ applies }) => applies);

/** The clients as palette entries, most urgent first. */
export function toClientCommands(
  clients: ClientSummary[],
  activeClientId: string | undefined,
  onSelect: (clientId: string) => void,
): CommandItem[] {
  return clients
    .map((client) => ({ client, urgency: urgencyOf(client) }))
    .toSorted((a, b) => a.urgency.rank - b.urgency.rank)
    .map(({ client, urgency }) => {
      const needs = needsOf(client);
      return {
        id: `client-${client.id}`,
        label: client.name,
        group: urgency.group,
        icon: urgency.Icon,
        keywords: [client.contactName, client.modeLabel, ...needs.map((need) => need.keywords)],
        badge:
          needs.length > 0 ? (
            <Pill className={urgency.pillClassName}>
              {needs.map((need) => need.pill).join(" · ")}
            </Pill>
          ) : (
            <Pill className={HEALTHY.pillClassName}>{client.stats.pulledCount} OK</Pill>
          ),
        hint: client.id === activeClientId ? "Active" : `${client.stats.pulledCount} rows`,
        onSelect: () => onSelect(client.id),
      };
    });
}

function Pill({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", className)}>
      {children}
    </span>
  );
}
