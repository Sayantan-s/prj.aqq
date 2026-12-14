import { useEffect, useRef, useState } from "react";

const MIN_HEIGHT = 160;
const INITIAL_HEIGHT = 440;

/** The height of the space the virtualized table has to fill. */
export function useViewportHeight() {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(INITIAL_HEIGHT);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const next = Math.floor(el.clientHeight);
      if (next > MIN_HEIGHT) setHeight(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, height };
}
