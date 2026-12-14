"use client";

import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Closes the drawer it sits in. */
export function CloseButton({
  label,
  onClose,
  className,
}: {
  label: string;
  onClose: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label={label}
      className={cn(
        "flex size-8 press items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground",
        className,
      )}
    >
      <X className="size-4" />
    </button>
  );
}
