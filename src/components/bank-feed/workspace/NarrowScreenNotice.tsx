"use client";

import { Monitor } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/motion/button/base";

/** Covers the app on screens too narrow for the board, until it is dismissed. */
export function NarrowScreenNotice() {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  return (
    <section
      aria-label="Switch to desktop view"
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 p-6 backdrop-blur-md md:hidden"
    >
      <div className="flex w-full max-w-sm flex-col items-center rounded-2xl border border-border bg-card p-6 text-center shadow-[0_16px_44px_-12px_rgb(0_0_0/0.2)]">
        <div className="flex size-12 items-center justify-center rounded-xl border border-primary/30 bg-gradient-to-br from-primary/20 to-emerald-500/10 text-primary">
          <Monitor className="size-6" />
        </div>
        <div className="mt-4 flex items-center gap-1.5">
          <span className="text-xs font-semibold tracking-tight text-foreground">Aqqrue</span>
          <span className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            Bank Feed
          </span>
        </div>
        <h2 className="mt-2 text-base font-semibold tracking-tight text-foreground">
          Switch to desktop view
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          The 4-column exception Kanban, account strip, and QuickBooks ledger inspector require a
          viewport of <strong>768px or wider</strong>.
        </p>
        <div className="mt-4 w-full rounded-lg border border-border bg-background px-3 py-2 text-[11px] text-muted-foreground">
          Expand your browser window or open this workspace on a tablet/desktop screen.
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setDismissed(true)}
          className="mt-3 text-[11px] text-muted-foreground hover:text-foreground"
        >
          Continue in compact view anyway
        </Button>
      </div>
    </section>
  );
}
