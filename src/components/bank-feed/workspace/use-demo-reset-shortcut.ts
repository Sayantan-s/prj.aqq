import { useEffect, useEffectEvent } from "react";

/** How long after Ctrl+R a D still completes the shortcut. */
const CHORD_MS = 1_000;

/** By position where it can be, so the shortcut works on any keyboard layout. */
function readKey({ code, key }: KeyboardEvent) {
  if (code === "KeyR") return "r";
  if (code === "KeyD") return "d";
  return key.toLowerCase();
}

/** Ctrl+R+D resets the demo, with the keys held together or D pressed just after. */
export function useDemoResetShortcut(reset: () => void) {
  const onReset = useEffectEvent(reset);

  useEffect(() => {
    const held = new Set<string>();
    let chordExpiresAt = 0;
    const clear = () => {
      held.clear();
      chordExpiresAt = 0;
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const key = readKey(event);
      if (key !== "r" && key !== "d") return;

      const onlyCtrl = event.ctrlKey && !event.metaKey && !event.altKey;
      if (onlyCtrl) {
        if (!event.repeat) held.add(key);
        if (key === "r") {
          event.preventDefault();
          chordExpiresAt = Date.now() + CHORD_MS;
        }
      }
      const bothHeld = onlyCtrl && held.has("r") && held.has("d");
      const completesChord = key === "d" && Date.now() <= chordExpiresAt;
      if (!bothHeld && !completesChord) return;

      event.preventDefault();
      clear();
      onReset();
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === "Control") held.clear();
      else held.delete(readKey(event));
    };

    const controller = new AbortController();
    const { signal } = controller;
    window.addEventListener("keydown", onKeyDown, { signal });
    window.addEventListener("keyup", onKeyUp, { signal });
    window.addEventListener("blur", clear, { signal });
    return () => controller.abort();
  }, []);
}
