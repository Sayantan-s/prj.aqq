"use client";

import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const HOLD_MS = 1000;

/**
 * Runs `onHold` once it has been held for a second, by pointer, Space or Enter. It fills as it is
 * held and empties as soon as it is let go. The label never changes, so nothing in it moves.
 */
export function HoldButton({
  onHold,
  className,
  children,
}: {
  onHold: () => void;
  /** Sets the size and text size. */
  className?: string;
  children: ReactNode;
}) {
  const [holding, setHolding] = useState(false);
  // The timer decides, not the end of the fill, so reduced motion can't shorten the hold.
  const timer = useRef<number | undefined>(undefined);

  const cancel = () => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    setHolding(false);
  };
  const start = () => {
    if (timer.current !== undefined) return;
    setHolding(true);
    timer.current = window.setTimeout(() => {
      cancel();
      onHold();
    }, HOLD_MS);
  };
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      timer.current = undefined;
    },
    [],
  );

  const isHoldKey = (event: KeyboardEvent) => event.key === " " || event.key === "Enter";
  const label = "flex items-center justify-center gap-1.5";

  return (
    <button
      type="button"
      onPointerDown={(event) => event.button === 0 && start()}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onKeyDown={(event) => {
        if (!isHoldKey(event)) return;
        event.preventDefault();
        if (!event.repeat) start();
      }}
      onKeyUp={(event) => isHoldKey(event) && cancel()}
      onBlur={cancel}
      // A long press on a touch screen would open the browser's menu.
      onContextMenu={(event) => event.preventDefault()}
      className={cn(
        "relative shrink-0 press touch-manipulation overflow-hidden rounded-lg border border-border bg-background font-medium text-destructive select-none [-webkit-touch-callout:none] [@media(hover:hover)_and_(pointer:fine)]:hover:border-destructive/40",
        label,
        className,
      )}
    >
      {children}
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute -inset-px bg-destructive text-destructive-foreground transition-[clip-path]",
          label,
          holding
            ? "ease-linear [clip-path:inset(0_0_0_0)]"
            : "duration-200 ease-(--ease-out) [clip-path:inset(0_100%_0_0)]",
        )}
        style={holding ? { transitionDuration: `${HOLD_MS}ms` } : undefined}
      >
        {children}
      </span>
    </button>
  );
}
