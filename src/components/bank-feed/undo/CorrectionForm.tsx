"use client";

import { useState } from "react";
import { Button } from "@/components/motion/button/base";
import { Input } from "@/components/motion/input";
import { CATEGORY_FIELD_CLASSES, CategorySelect } from "@/components/shared/CategorySelect";
import { TEXT_FIELD_CLASSES } from "@/components/shared/field-classes";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { formatMoney } from "@/lib/bank-feed/money";
import { useBankFeedActions } from "../bank-feed-actions";

export function CorrectionForm({
  transaction,
  onClose,
}: {
  transaction: FeedRow;
  onClose: () => void;
}) {
  const { saveCorrection } = useBankFeedActions();
  const [category, setCategory] = useState(transaction.correction?.toCategory);
  const [memo, setMemo] = useState(
    transaction.correction?.memo ??
      `Reclass ${transaction.cleanMerchant} ${transaction.qboEntryId}`,
  );
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!category) return;
    setSaving(true);
    const saved = await saveCorrection(transaction.id, { toCategory: category, memo });
    setSaving(false);
    if (saved) onClose();
  };

  return (
    <div className="space-y-3 border-t border-border pt-3">
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Moves ${formatMoney(transaction.amount)} to the right category with a journal entry dated
        today. The bank balance and the original entry don&apos;t change.
      </p>
      <div>
        <span className="block text-[11px] font-medium text-muted-foreground">
          Correct category
        </span>
        <CategorySelect
          value={category}
          onChange={setCategory}
          exclude={transaction.proposedCategory}
          className="mt-1"
          classNames={CATEGORY_FIELD_CLASSES}
        />
      </div>
      <Input
        id="correction-memo"
        label="Memo"
        type="text"
        value={memo}
        maxLength={500}
        onChange={setMemo}
        classNames={TEXT_FIELD_CLASSES}
      />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onClose} className="h-9 rounded-lg">
          Cancel
        </Button>
        <Button
          size="sm"
          disabled={!category || saving}
          onClick={() => void save()}
          className="h-9 rounded-lg"
        >
          Save Draft
        </Button>
      </div>
    </div>
  );
}
