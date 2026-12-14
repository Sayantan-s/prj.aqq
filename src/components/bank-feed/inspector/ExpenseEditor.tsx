"use client";

import { useState } from "react";
import { Button } from "@/components/motion/button/base";
import { Checkbox } from "@/components/motion/checkbox";
import { Input } from "@/components/motion/input";
import { CATEGORY_FIELD_CLASSES, CategorySelect } from "@/components/shared/CategorySelect";
import { TEXT_FIELD_CLASSES } from "@/components/shared/field-classes";
import { SaveTiming } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import type { RoutineCluster } from "@/lib/bank-feed/routine-clusters";
import { useBankFeedActions } from "../bank-feed-actions";

const VENDOR_CLASSES = { ...TEXT_FIELD_CLASSES, input: "px-2.5 text-xs font-medium" };

export function ExpenseEditor({
  transaction,
  cluster,
}: {
  transaction: FeedRow;
  cluster?: RoutineCluster;
}) {
  const { edit } = useBankFeedActions();
  const [showMoreFields, setShowMoreFields] = useState(false);
  const { id } = transaction;

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card/40 p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <span className="block text-[11px] font-medium text-muted-foreground">
            QBO Category / Account
          </span>
          <CategorySelect
            value={transaction.proposedCategory}
            onChange={(proposedCategory) => edit(id, { proposedCategory })}
            className="mt-1"
            classNames={CATEGORY_FIELD_CLASSES}
          />
        </div>

        <div>
          <Input
            id="qbo-vendor"
            label="Vendor / Payee"
            type="text"
            value={transaction.vendorName}
            maxLength={200}
            onChange={(vendorName) => edit(id, { vendorName }, SaveTiming.AfterTyping)}
            classNames={VENDOR_CLASSES}
          />
        </div>
      </div>

      <Input
        id="qbo-memo"
        label="Memo / Description"
        type="text"
        value={transaction.memo}
        maxLength={500}
        onChange={(memo) => edit(id, { memo }, SaveTiming.AfterTyping)}
        classNames={TEXT_FIELD_CLASSES}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
        <Checkbox
          checked={transaction.rememberRule}
          onCheckedChange={(rememberRule) => edit(id, { rememberRule })}
          label={`Remember for future ${transaction.cleanMerchant} charges`}
          className="gap-2 text-[11px] text-muted-foreground"
        />
        <button
          type="button"
          onClick={() => setShowMoreFields((v) => !v)}
          className="font-medium text-primary hover:underline"
        >
          {showMoreFields ? "Hide Class / Receipt" : "Class & Receipt"}
        </button>
      </div>

      {showMoreFields && (
        <div className="grid grid-cols-2 gap-2 border-t border-border pt-2.5 text-[11px] text-muted-foreground">
          <div className="rounded-lg border border-border bg-background px-2.5 py-1.5">
            Class: <strong className="text-foreground">R&amp;D Operations</strong>
          </div>
          <div className="rounded-lg border border-border bg-background px-2.5 py-1.5">
            Receipt: <strong className="text-foreground">Auto-matched PDF</strong>
          </div>
        </div>
      )}

      {cluster && <ApplyToCluster transaction={transaction} cluster={cluster} />}
    </div>
  );
}

function ApplyToCluster({
  transaction,
  cluster: { merchant, rows },
}: {
  transaction: FeedRow;
  cluster: RoutineCluster;
}) {
  const { editCluster } = useBankFeedActions();
  const apply = () => {
    const { proposedCategory, vendorName, memo, rememberRule } = transaction;
    const otherIds = rows.map((row) => row.id).filter((id) => id !== transaction.id);
    editCluster(otherIds, { proposedCategory, vendorName, memo, rememberRule }, merchant);
  };

  return (
    <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
      <span className="text-[11px] text-muted-foreground">
        Apply these fields across all {rows.length} {merchant} rows
      </span>
      <Button
        variant="outline"
        size="sm"
        onClick={apply}
        className="h-7 shrink-0 rounded-md px-2.5 text-[11px]"
      >
        Apply to all {rows.length}
      </Button>
    </div>
  );
}
