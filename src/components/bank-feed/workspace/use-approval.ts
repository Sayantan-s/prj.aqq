import { useState } from "react";
import type { ButtonState } from "@/components/motion/button/stateful";
import { ApprovalOutcome } from "@/lib/bank-feed/enums";
import type { BankFeed } from "../data/use-bank-feed";
import { clearedToast, matchPendingToast } from "./toasts";
import type { FeedActionDeps } from "./use-feed-actions";

/** How long the bulk button shows how it went. */
const RESULT_MS = 1_800;

export function useApproval({
  feed,
  clientId,
  openRow,
  toaster,
}: Pick<FeedActionDeps, "clientId" | "openRow" | "toaster"> & { feed: Pick<BankFeed, "approve"> }) {
  const [batchState, setBatchState] = useState<ButtonState>("idle");

  const report = (result: NonNullable<Awaited<ReturnType<BankFeed["approve"]>>>) => {
    const stuck = result.results.find(
      ({ outcome }) => outcome === ApprovalOutcome.MatchPending,
    )?.transaction;
    toaster.show(
      stuck
        ? matchPendingToast(result, stuck, () => openRow.open(clientId, stuck.id))
        : clearedToast(result.clearedCount),
    );
    return !stuck;
  };

  return {
    batchState,
    approve: async (ids: string[]) => {
      if (ids.length === 0) return false;
      const result = await feed.approve(ids);
      if (!result) return false;
      // A row that got stuck stays open, so it can be finished there.
      if (report(result)) openRow.close();
      return true;
    },
    approveBatch: async (ids: string[]) => {
      if (ids.length === 0) return false;
      setBatchState("loading");
      const result = await feed.approve(ids);
      setBatchState(result?.matchPendingCount === 0 ? "success" : "error");
      window.setTimeout(() => setBatchState("idle"), RESULT_MS);
      if (result) report(result);
      return result !== null;
    },
  };
}
