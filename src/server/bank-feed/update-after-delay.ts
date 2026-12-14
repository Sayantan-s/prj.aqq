import { ErrorCode } from "@/lib/bank-feed/enums";
import { ApiException } from "../errors";
import type { DemoState } from "./state";
import { store } from "./store";

/**
 * Waits outside the write queue so a slow call never blocks another, then checks and writes in
 * one step. Fails if the demo was reset while waiting.
 */
export async function updateAfterDelay<T>(ms: number, mutate: (draft: DemoState) => T) {
  const { seedId } = await store.read();
  await new Promise((resolve) => setTimeout(resolve, ms));
  return store.update((draft) => {
    if (draft.seedId !== seedId) {
      throw new ApiException(ErrorCode.DemoReset, "The demo was reset while this was running.");
    }
    return mutate(draft);
  });
}
