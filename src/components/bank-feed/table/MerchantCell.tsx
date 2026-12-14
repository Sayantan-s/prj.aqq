"use client";

import { Pencil } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { EASE_OUT } from "@/lib/ease";
import { cn } from "@/lib/utils";
import { useBankFeedActions } from "../bank-feed-actions";

export function MerchantCell({
  transaction,
  selected,
  isNew,
  justArrived,
}: {
  transaction: FeedRow;
  selected: boolean;
  isNew: boolean;
  /** Arrived a moment ago, so its tag animates in instead of just being there. */
  justArrived: boolean;
}) {
  const { openTransaction } = useBankFeedActions();
  return (
    <button
      type="button"
      aria-label={`Inspect ${transaction.cleanMerchant}`}
      onClick={() => openTransaction(transaction.id)}
      className={cn("flex w-full flex-col text-left leading-tight", selected && "text-primary")}
    >
      <div className="flex items-center gap-1.5">
        <span className="truncate text-xs font-semibold text-foreground hover:text-primary hover:underline">
          {transaction.cleanMerchant}
        </span>
        <AnimatePresence initial={justArrived}>{isNew && <NewTag key="new-tag" />}</AnimatePresence>
        {transaction.userEdited && (
          <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
            <Pencil className="size-2.5" />
            Edited
          </span>
        )}
      </div>
      <span className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">
        {transaction.bankDescription}
      </span>
    </button>
  );
}

const FULL_MOTION = {
  initial: { opacity: 0, scale: 0.92, filter: "blur(2px)" },
  exit: {
    opacity: 0,
    scale: 0.94,
    filter: "blur(2px)",
    transition: { duration: 0.14, ease: EASE_OUT },
  },
  transition: { duration: 0.2, ease: EASE_OUT },
};
const REDUCED_MOTION = {
  initial: { opacity: 0 },
  exit: { opacity: 0, transition: { duration: 0.12 } },
  transition: { duration: 0.12 },
};

function NewTag() {
  const reduceMotion = useReducedMotion();
  return (
    <motion.span
      {...(reduceMotion ? REDUCED_MOTION : FULL_MOTION)}
      animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300"
    >
      <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" />
      New
    </motion.span>
  );
}
