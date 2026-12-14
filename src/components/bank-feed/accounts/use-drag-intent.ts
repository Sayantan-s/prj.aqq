import { type MouseEvent, type PointerEvent, useRef, useState } from "react";

/** A press that moves less than this is a click, not a drag. */
export const DRAG_INTENT_PX = 6;

/** Tells a drag from a click, so letting go after a drag doesn't also press a card. */
export function useDragIntent() {
  const press = useRef({ active: false, startX: 0, moved: false });
  const [isDragging, setIsDragging] = useState(false);

  const end = () => {
    if (!press.current.active) return;
    press.current.active = false;
    setIsDragging(false);
    // The click that ends a drag comes right after this, and still has to be caught.
    window.setTimeout(() => {
      press.current.moved = false;
    }, 0);
  };

  return {
    isDragging,
    handlers: {
      onPointerDown: (event: PointerEvent) => {
        if (event.button !== 0) return;
        press.current = { active: true, startX: event.clientX, moved: false };
      },
      onPointerMove: (event: PointerEvent) => {
        const { active, moved, startX } = press.current;
        if (!active || moved || Math.abs(event.clientX - startX) < DRAG_INTENT_PX) return;
        press.current.moved = true;
        setIsDragging(true);
      },
      onPointerUp: end,
      onPointerCancel: end,
      onClickCapture: (event: MouseEvent) => {
        if (!press.current.moved) return;
        event.preventDefault();
        event.stopPropagation();
      },
    },
  };
}
