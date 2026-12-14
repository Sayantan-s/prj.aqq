"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/motion/select";
import { CATEGORIES, type Category } from "@/lib/bank-feed/enums";
import { cn } from "@/lib/utils";

interface CategorySelectProps extends Pick<
  React.ComponentProps<typeof Select>,
  "open" | "onOpenChange" | "className"
> {
  value: Category | undefined;
  onChange: (category: Category) => void;
  placeholder?: string;
  /** Left out of the list, such as the category being corrected. */
  exclude?: Category;
  classNames: { trigger: string; list: string; item: string };
}

export function CategorySelect({
  value,
  onChange,
  placeholder = "Choose category",
  exclude,
  classNames,
  ...select
}: CategorySelectProps) {
  const choose = (chosen: string) => {
    const category = CATEGORIES.find((c) => c === chosen);
    if (category) onChange(category);
  };

  return (
    <Select value={value} onValueChange={choose} {...select}>
      <SelectTrigger className={classNames.trigger}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <div className={cn("overflow-y-auto", classNames.list)}>
          {CATEGORIES.filter((category) => category !== exclude).map((category) => (
            <SelectItem key={category} value={category} className={classNames.item}>
              {category}
            </SelectItem>
          ))}
        </div>
      </SelectContent>
    </Select>
  );
}

/** The sizes used in forms, next to 36px fields. */
export const CATEGORY_FIELD_CLASSES = {
  trigger: "h-9 rounded-lg px-2.5 text-xs font-medium",
  list: "max-h-56",
  item: "text-xs",
};
