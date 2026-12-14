import { useEffect, useEffectEvent } from "react";

/** An old link, a long absence or a reset can leave the screen on something that is gone. */
export function useLeaveWhatIsGone(isGone: boolean, leave: () => void) {
  const onGone = useEffectEvent(leave);
  useEffect(() => {
    if (isGone) onGone();
  }, [isGone]);
}
