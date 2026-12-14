import useEmblaCarousel from "embla-carousel-react";
import { useReducedMotion } from "motion/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ALL_ACCOUNTS } from "@/lib/bank-feed/place";
import { DRAG_INTENT_PX } from "./use-drag-intent";

/** Cards kept rendered on each side of the ones in view. */
const OVERSCAN = 2;
const CARD_GAP_PX = 12;
/** A card this close to an edge is under its fade. */
const FADE_PX = 48;
const EDGE_PX = 4;

type EmblaApi = NonNullable<ReturnType<typeof useEmblaCarousel>[1]>;

const CAROUSEL_EVENTS = ["init", "reInit", "select", "slidesInView", "scroll", "settle"] as const;

function readScrollEdges(embla: EmblaApi) {
  const progress = embla.scrollProgress();
  const overflows = embla.scrollSnapList().length > 1;
  return {
    canScrollPrev: embla.canScrollPrev() || (overflows && progress > 0.005),
    canScrollNext: embla.canScrollNext() || (overflows && progress < 0.995),
  };
}

/** Where to scroll so a card is fully visible, with its neighbour if there's room. Null if it is. */
function findRevealingSnap(embla: EmblaApi, index: number) {
  const slide = embla.slideNodes()[index]?.getBoundingClientRect();
  if (!slide) return null;
  const viewport = embla.rootNode().getBoundingClientRect();
  const { canScrollPrev, canScrollNext } = readScrollEdges(embla);

  const left = viewport.left + (canScrollPrev ? FADE_PX : EDGE_PX);
  const right = viewport.right - (canScrollNext ? FADE_PX : EDGE_PX);
  if (slide.left >= left && slide.right <= right) return null;

  const stride = Math.max(1, slide.width + CARD_GAP_PX);
  const slots = Math.max(1, Math.floor(viewport.width / stride));
  const lastSnap = Math.max(0, embla.scrollSnapList().length - 1);
  const isPastLeft = slide.left < left;
  const snap = isPastLeft
    ? index - (index > 0 && slots >= 2 ? 1 : 0)
    : Math.max(0, index - (slots >= 3 ? slots - 2 : slots - 1));
  return Math.min(snap, lastSnap);
}

/** Scrolls the account cards, renders only those near the view, and reveals the selected one. */
export function useAccountCarousel(accountIds: string[], selectedAccountId: string) {
  const reduceMotion = useReducedMotion();
  const options = useMemo(
    () => ({
      align: "start" as const,
      dragFree: true,
      containScroll: "trimSnaps" as const,
      dragThreshold: DRAG_INTENT_PX,
      duration: reduceMotion ? 0 : 24,
      skipSnaps: Boolean(reduceMotion),
    }),
    [reduceMotion],
  );
  const [viewportRef, embla] = useEmblaCarousel(options);

  const lastIndex = accountIds.length - 1;
  const [edges, setEdges] = useState({ canScrollPrev: false, canScrollNext: lastIndex > 2 });
  const [range, setRange] = useState({ start: 0, end: Math.min(Math.max(0, lastIndex), 4) });

  const syncState = useCallback(() => {
    if (!embla) return;
    const next = readScrollEdges(embla);
    setEdges((prev) =>
      prev.canScrollPrev === next.canScrollPrev && prev.canScrollNext === next.canScrollNext
        ? prev
        : next,
    );

    const inView = embla.slidesInView();
    if (inView.length === 0) return;
    const start = Math.max(0, Math.min(...inView) - OVERSCAN);
    const end = Math.min(lastIndex, Math.max(...inView) + OVERSCAN);
    setRange((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
  }, [embla, lastIndex]);

  const signature = accountIds.join("|");
  useEffect(() => {
    if (!embla) return;
    embla.reInit(options);
    embla.scrollTo(0, true);
  }, [signature, embla, options]);

  useEffect(() => {
    if (!embla) return;
    const frame = requestAnimationFrame(syncState);
    for (const event of CAROUSEL_EVENTS) embla.on(event, syncState);
    return () => {
      cancelAnimationFrame(frame);
      for (const event of CAROUSEL_EVENTS) embla.off(event, syncState);
    };
  }, [embla, syncState]);

  useEffect(() => {
    if (!embla || selectedAccountId === ALL_ACCOUNTS) return;
    const index = signature.split("|").indexOf(selectedAccountId);
    if (index < 0) return;
    const frame = requestAnimationFrame(() => {
      const snap = findRevealingSnap(embla, index);
      if (snap !== null) embla.scrollTo(snap, Boolean(reduceMotion));
    });
    return () => cancelAnimationFrame(frame);
  }, [embla, reduceMotion, selectedAccountId, signature]);

  return {
    viewportRef,
    ...edges,
    scrollPrev: () => embla?.scrollPrev(),
    scrollNext: () => embla?.scrollNext(),
    isRendered: (index: number) => index >= range.start && index <= range.end,
  };
}
