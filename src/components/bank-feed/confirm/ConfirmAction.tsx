"use client";

import { TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/motion/button/base";
import { StatefulButton } from "@/components/motion/button/stateful";
import { MorphingModal } from "@/components/motion/morphing-modal";
import type { Confirmation } from "./confirmations";

export function ConfirmAction({
  confirmation,
  onClose,
}: {
  confirmation: Confirmation | null;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  const confirm = async () => {
    if (!confirmation || busy) return;
    // Both buttons are about to be disabled, which would drop focus out of the dialog.
    bodyRef.current?.focus();
    setBusy(true);
    const done = await confirmation.run();
    setBusy(false);
    if (done) onClose();
  };

  return (
    <MorphingModal
      viewId={confirmation?.id ?? null}
      // Closing part-way would hide whether it worked.
      onClose={() => !busy && onClose()}
      placement="center"
      className="max-w-md"
    >
      {confirmation && (
        <div ref={bodyRef} tabIndex={-1} aria-busy={busy} className="outline-none">
          <h2 className="text-base font-semibold tracking-tight text-balance text-foreground">
            {confirmation.title}
          </h2>

          <dl className="mt-4 max-h-[40vh] divide-y divide-border overflow-y-auto rounded-xl border border-border bg-card/60 px-3.5 text-xs">
            {confirmation.facts.map(({ label, value }) => (
              <div key={label} className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="shrink-0 text-muted-foreground">{label}</dt>
                <dd className="text-right font-medium text-pretty text-foreground tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          {confirmation.warning && (
            <p className="mt-3 flex gap-2 rounded-lg bg-amber-500/15 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              {confirmation.warning}
            </p>
          )}

          <p className="mt-3 text-xs leading-relaxed text-pretty text-muted-foreground">
            {confirmation.effect}
          </p>

          {/* Cancel comes first so it takes focus, and Enter can't confirm by accident. */}
          <div className="mt-5 grid grid-cols-2 gap-2">
            <Button variant="outline" disabled={busy} onClick={onClose} className="rounded-lg">
              Cancel
            </Button>
            <StatefulButton
              state={busy ? "loading" : "idle"}
              loadingText={confirmation.busyLabel}
              onClick={() => void confirm()}
              className="rounded-lg px-3"
            >
              {confirmation.confirmLabel}
            </StatefulButton>
          </div>
        </div>
      )}
    </MorphingModal>
  );
}
