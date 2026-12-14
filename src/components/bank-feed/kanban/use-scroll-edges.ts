import { useCallback, useEffect, useRef, useState } from "react";

const EDGE_PX = 4;

/** Whether there is more to see above or below. Checked again when `itemCount` changes. */
export function useScrollEdges(itemCount: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [hasMoreAbove, setHasMoreAbove] = useState(false);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setHasMoreAbove(el.scrollTop > EDGE_PX);
    setHasMoreBelow(el.scrollHeight - el.clientHeight - el.scrollTop > EDGE_PX);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const frame = requestAnimationFrame(update);
    if (typeof ResizeObserver === "undefined") return () => cancelAnimationFrame(frame);
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [itemCount, update]);

  return { ref, update, hasMoreAbove, hasMoreBelow };
}
