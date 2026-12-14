"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/motion/button/base";
import type { ApiFailure } from "@/lib/api";
import { ErrorCode } from "@/lib/bank-feed/enums";

export function FeedError({
  failure,
  onRetry,
  onReset,
}: {
  failure: ApiFailure;
  onRetry: () => void;
  onReset: () => void;
}) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-6 py-24 text-center">
      <AlertTriangle className="size-5 text-amber-600" />
      <div>
        <p className="text-sm font-semibold text-foreground">The bank feed didn&rsquo;t load</p>
        <p className="mt-1 text-xs text-muted-foreground">{failure.error.message}</p>
        <p className="mt-1 font-mono text-[10px] text-muted-foreground">{failure.requestId}</p>
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={onRetry} className="rounded-lg">
          Try again
        </Button>
        {failure.error.code === ErrorCode.StateUnreadable && (
          <Button size="sm" variant="outline" onClick={onReset} className="rounded-lg">
            Reset demo
          </Button>
        )}
      </div>
    </div>
  );
}
