import { Sparkles } from "lucide-react";
import type { FeedRow } from "@/lib/bank-feed/feed-row";

export function AiReasoning({ transaction }: { transaction: FeedRow }) {
  return (
    <div className="rounded-xl border border-primary/25 bg-gradient-to-br from-primary/[0.16] via-info/[0.07] to-background p-4 shadow-[0_6px_20px_-10px] shadow-primary/35">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
          <span className="flex size-6 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Sparkles className="size-3.5" />
          </span>
          Why Aqqrue proposed this
        </span>
        <span className="text-[11px] font-medium text-foreground/70 tabular-nums">
          {transaction.aiConfidence}% AI confidence
        </span>
      </div>
      <p className="mt-2.5 min-h-[2lh] text-sm leading-relaxed text-pretty text-foreground">
        {transaction.aiExplanation}
      </p>
    </div>
  );
}
