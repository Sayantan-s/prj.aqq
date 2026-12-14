import { AnimatedBadge } from "@/components/motion/animated-badge";
import { ActionType, InFlightStatus, Readiness } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { isUnconfirmed } from "@/lib/bank-feed/row-rules";
import { undoStatus } from "../undo/undo-status";

type BadgeStatus = React.ComponentProps<typeof AnimatedBadge>["status"];

function describe(transaction: FeedRow): [BadgeStatus, string] | null {
  switch (transaction.readiness) {
    case Readiness.Ready:
      return null;
    case Readiness.NeedsChoice:
      return ["warning", `Choose Match (${transaction.matchCandidates.length})`];
    case Readiness.MissingDocument:
      return transaction.proposedAction === ActionType.Split
        ? ["danger", "Blocked: No CSV"]
        : ["neutral", "Needs Info"];
    case Readiness.WaitingOnClient:
      return ["neutral", "Waiting on Client"];
    case Readiness.ClientReplied:
      return ["info", "Client Replied"];
    case Readiness.MatchPending:
      return [
        "warning",
        isUnconfirmed(transaction) ? "Check Unconfirmed" : "Partial: Match Pending",
      ];
    case Readiness.Cleared: {
      const status = undoStatus(transaction);
      return ["success", status ? `Cleared · ${status}` : "Cleared in QBO"];
    }
    case InFlightStatus.Syncing:
      return ["loading", "Syncing QBO"];
    case InFlightStatus.Undoing:
      return ["loading", "Checking QBO"];
  }
}

export function ReadinessPill({ transaction }: { transaction: FeedRow }) {
  const badge = describe(transaction);
  if (!badge) {
    return (
      <span className="inline-flex items-center rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-medium text-muted-foreground hover:border-border-strong">
        Ready
      </span>
    );
  }
  const [status, label] = badge;
  return (
    <AnimatedBadge status={status} size="sm">
      {label}
    </AnimatedBadge>
  );
}
