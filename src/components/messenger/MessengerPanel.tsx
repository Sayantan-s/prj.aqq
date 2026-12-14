"use client";

import { ChevronLeft } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { SkeletonText } from "@/components/shared/Skeleton";
import { parseContact } from "@/lib/bank-feed/contact";
import { EASE_OUT } from "@/lib/ease";
import type { Topic } from "./conversation";

interface MessengerPanelProps {
  ref: React.Ref<HTMLElement>;
  open: boolean;
  /** What the chat on screen is about, or null for the inbox. */
  topic: Topic | null;
  /** A chat is open, but what it is about is still on its way. */
  findingTopic: boolean;
  onBack: () => void;
  onClose: () => void;
  children: React.ReactNode;
}

/** The floating window, with a title for whichever screen is inside. */
export function MessengerPanel({
  ref,
  open,
  topic,
  findingTopic,
  onBack,
  onClose,
  children,
}: MessengerPanelProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const move = (transform: string) => (reduceMotion ? "none" : transform);

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.section
          ref={ref}
          aria-label={topic ? `Chat with ${parseContact(topic.contactName).name}` : "Messages"}
          initial={{ opacity: 0, transform: move("translateY(8px) scale(0.96)") }}
          animate={{ opacity: 1, transform: move("translateY(0px) scale(1)") }}
          exit={{
            opacity: 0,
            transform: move("translateY(4px) scale(0.98)"),
            transition: { duration: 0.14, ease: EASE_OUT },
          }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
          // Grows out of the button that opened it.
          style={{ transformOrigin: "calc(100% - 24px) calc(100% + 36px)" }}
          onKeyDown={(event) => {
            if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
            event.stopPropagation();
            onClose();
          }}
          className="absolute right-0 bottom-full mb-3 flex h-[min(580px,calc(100dvh-6.5rem))] w-[min(384px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-[0_24px_60px_-16px_rgb(0_0_0/0.28)]"
        >
          <header className="flex shrink-0 items-center gap-2 px-4 py-3">
            {(topic || findingTopic) && (
              <button
                type="button"
                aria-label="Back to all messages"
                onClick={onBack}
                className="-ml-2 flex size-8 shrink-0 press items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ChevronLeft className="size-4.5" />
              </button>
            )}
            <PanelTitle topic={topic} findingTopic={findingTopic} />
          </header>
          {children}
        </motion.section>
      )}
    </AnimatePresence>
  );
}

function PanelTitle({ topic, findingTopic }: Pick<MessengerPanelProps, "topic" | "findingTopic">) {
  const contact = topic && parseContact(topic.contactName);
  const title = contact?.name ?? (findingTopic ? <SkeletonText className="w-24" /> : "Messages");
  const subtitle = topic ? (
    [topic.clientName, contact?.role].filter(Boolean).join(" · ")
  ) : findingTopic ? (
    <SkeletonText className="w-32" />
  ) : (
    "All clients"
  );

  return (
    <div className="min-w-0 flex-1">
      <h2 className="truncate text-sm font-semibold tracking-tight text-foreground">{title}</h2>
      <p className="truncate text-[11px] text-muted-foreground">{subtitle}</p>
    </div>
  );
}
