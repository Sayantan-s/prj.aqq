"use client";

import { MessageSquare, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface MessengerToggleProps extends Pick<
  React.ComponentProps<"button">,
  "ref" | "onClick" | "onKeyDown"
> {
  open: boolean;
  unreadCount: number;
}

function toggleLabel(open: boolean, unreadCount: number) {
  if (open) return "Close messages";
  return unreadCount > 0 ? `Open messages, ${unreadCount} unread` : "Open messages";
}

/** The round button the messenger grows out of. */
export function MessengerToggle({ open, unreadCount, ...button }: MessengerToggleProps) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={toggleLabel(open, unreadCount)}
      {...button}
      className="relative flex size-12 press items-center justify-center rounded-full bg-foreground text-background shadow-[0_10px_28px_-8px_rgb(0_0_0/0.35)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      {[
        { Icon: MessageSquare, shown: !open },
        { Icon: X, shown: open },
      ].map(({ Icon, shown }, index) => (
        <Icon
          key={index}
          aria-hidden
          className={cn(
            "absolute size-5 transition-[opacity,transform,filter] duration-200 ease-(--ease-out) motion-reduce:transition-opacity",
            !shown && "scale-75 opacity-0 blur-[2px] motion-reduce:scale-100",
          )}
        />
      ))}
      <span
        aria-hidden
        className={cn(
          "absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-sky-600 px-1 text-[11px] font-semibold text-white tabular-nums ring-2 ring-background transition-[opacity,transform] duration-200 ease-(--ease-out)",
          unreadCount === 0 && "scale-90 opacity-0",
        )}
      >
        {unreadCount || ""}
      </span>
    </button>
  );
}
