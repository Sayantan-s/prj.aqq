import { AnimatedBadge } from "@/components/motion/animated-badge";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { MessageSender } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { lastMessageFrom } from "@/lib/bank-feed/row-rules";

/** The question, the answer and any earlier note together, so work resumes without rereading. */
export function ClientReplyCallout({ transaction }: { transaction: FeedRow }) {
  const { clientMessages, priorNote } = transaction;
  const reply = lastMessageFrom(MessageSender.Client, clientMessages);
  const question = lastMessageFrom(MessageSender.Accountant, clientMessages);
  if (!reply) return null;

  return (
    <div className="space-y-2.5 rounded-xl border border-sky-300 bg-sky-50/50 p-4 dark:border-sky-900 dark:bg-sky-950/20">
      <div className="flex items-center justify-between">
        <AnimatedBadge status="info" size="sm">
          Client Replied · Zero-Friction Resume
        </AnimatedBadge>
        <span className="text-[11px] font-medium text-sky-700 dark:text-sky-300">
          <RelativeTime value={reply.timestamp} />
        </span>
      </div>

      {question && (
        <p className="text-[11px] text-muted-foreground">
          <strong className="text-foreground">You asked:</strong> &ldquo;{question.text}&rdquo;
        </p>
      )}

      <div className="rounded-lg border border-sky-200 bg-background p-2.5 text-xs dark:border-sky-900">
        <span className="text-[10px] font-semibold text-sky-700 uppercase dark:text-sky-400">
          {reply.senderName}
        </span>
        <p className="mt-0.5 font-medium text-foreground">&ldquo;{reply.text}&rdquo;</p>
      </div>

      {priorNote && (
        <p className="rounded-md bg-background/80 px-2.5 py-1.5 text-[11px] text-muted-foreground">
          <strong className="text-foreground">Prior note preserved:</strong> {priorNote}
        </p>
      )}
    </div>
  );
}
