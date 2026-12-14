"use client";

import { Pencil } from "lucide-react";
import { CloseButton } from "@/components/shared/CloseButton";
import type { Account } from "@/lib/api";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { formatSignedMoney } from "@/lib/bank-feed/money";

export function InspectorHeader({
  transaction,
  account,
  onClose,
}: {
  transaction: FeedRow;
  account?: Account;
  onClose: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-border bg-card/60 px-6 py-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            {transaction.cleanMerchant}
          </h2>
          {account && (
            <span className="rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              {account.name} {account.mask}
            </span>
          )}
        </div>
        <div className="mt-0.5 flex items-center gap-2 text-[11px]">
          <p className="min-w-0 truncate font-mono text-muted-foreground">
            {transaction.date} · {transaction.bankDescription}
          </p>
          {/* On this line, where it can't wrap the title and push the form down. */}
          {transaction.userEdited && (
            <span
              title="Your changes are kept when this account syncs again"
              className="inline-flex shrink-0 items-center gap-1 font-medium text-primary"
            >
              <Pencil className="size-2.5" />
              Edited
            </span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <div className="text-right">
          <div className="text-lg font-bold text-foreground tabular-nums">
            {formatSignedMoney(transaction.amount)}
          </div>
          <span className="text-[10px] text-muted-foreground">
            {transaction.aiConfidence}% AI confidence
          </span>
        </div>
        <CloseButton label="Close inspector" onClose={onClose} />
      </div>
    </div>
  );
}
