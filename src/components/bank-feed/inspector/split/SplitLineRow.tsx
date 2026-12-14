"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Input } from "@/components/motion/input";
import { CategorySelect } from "@/components/shared/CategorySelect";
import type { SplitLine } from "@/lib/api";
import { SaveTiming } from "@/lib/bank-feed/enums";
import { cn } from "@/lib/utils";

const FIELD = "h-7 rounded-md bg-card/50";

const PICKER_CLASSES = {
  trigger: "h-7 rounded-md bg-card/50 px-2 text-[11px]",
  list: "max-h-52",
  item: "text-[11px]",
};

interface SplitLineRowProps {
  line: SplitLine;
  removable: boolean;
  pickerOpen: boolean;
  onPickerOpenChange: (open: boolean) => void;
  onChange: (patch: Partial<SplitLine>, timing?: SaveTiming) => void;
  onRemove: () => void;
}

export function SplitLineRow({
  line,
  removable,
  pickerOpen,
  onPickerOpenChange,
  onChange,
  onRemove,
}: SplitLineRowProps) {
  return (
    <div
      className={cn(
        "relative grid grid-cols-12 items-center gap-1.5 rounded-lg border border-border bg-background p-2",
        pickerOpen && "z-30",
      )}
    >
      <CategorySelect
        value={line.category}
        onChange={(category) => onChange({ category })}
        placeholder="Category"
        open={pickerOpen}
        onOpenChange={onPickerOpenChange}
        className="col-span-5"
        classNames={PICKER_CLASSES}
      />
      <Input
        type="text"
        aria-label="Split line memo"
        value={line.memo}
        placeholder="Memo"
        maxLength={500}
        onChange={(memo) => onChange({ memo }, SaveTiming.AfterTyping)}
        classNames={{ root: "col-span-3", field: FIELD, input: "px-1.5 text-[11px]" }}
      />
      <AmountInput
        value={line.amount}
        onChange={(amount) => onChange({ amount }, SaveTiming.AfterTyping)}
      />
      <button
        type="button"
        onClick={onRemove}
        disabled={!removable}
        aria-label="Remove split line"
        className="col-span-1 flex justify-center text-muted-foreground hover:text-destructive disabled:opacity-30"
      >
        <Trash2 className="size-3.5" />
      </button>
    </div>
  );
}

const parseAmount = (text: string) => Math.max(0, Math.round((parseFloat(text) || 0) * 100) / 100);

/** Keeps what was typed, such as "12." or nothing, while reporting a valid amount. */
function AmountInput({ value, onChange }: { value: number; onChange: (amount: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  // Show the real amount again once something else, such as "Fix Last Line", changes it.
  const shown = typed !== null && parseAmount(typed) === value ? typed : String(value);

  return (
    <Input
      type="number"
      step="0.01"
      min="0"
      aria-label="Split line amount"
      value={shown}
      onChange={(text) => {
        setTyped(text);
        onChange(parseAmount(text));
      }}
      classNames={{
        root: "col-span-3",
        field: FIELD,
        input: "px-1.5 text-right text-[11px] font-semibold tabular-nums",
      }}
    />
  );
}
