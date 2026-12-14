"use client";

import { ArrowUp } from "lucide-react";
import { useEffect, useRef } from "react";

const MAX_LENGTH = 1000;

/** Takes the focus as the chat opens, with the cursor after any draft. */
export function Composer({
  contactName,
  value,
  blocked,
  onChange,
  onSend,
}: {
  contactName: string;
  value: string;
  /** Sending waits: the chat is loading, or the last message is still on its way. */
  blocked: boolean;
  onChange: (text: string) => void;
  onSend: (text: string) => void;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const canSend = value.trim() !== "" && !blocked;

  useEffect(() => {
    const input = field.current;
    if (!input) return;
    input.focus({ preventScroll: true });
    input.setSelectionRange(input.value.length, input.value.length);
  }, []);

  const send = () => {
    if (canSend) onSend(value.trim());
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        send();
        field.current?.focus();
      }}
      className="shrink-0 border-t border-border p-3"
    >
      <div className="flex items-end gap-2 rounded-xl border border-border bg-background p-1.5 pl-3 transition-colors duration-150 focus-within:border-primary/60">
        <textarea
          ref={field}
          rows={1}
          maxLength={MAX_LENGTH}
          value={value}
          aria-label={`Message ${contactName}`}
          placeholder={`Message ${contactName}`}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            send();
          }}
          className="field-sizing-content max-h-28 min-h-8 flex-1 resize-none bg-transparent py-1.5 text-[13px] leading-5 outline-none placeholder:text-muted-foreground"
        />
        <button
          type="submit"
          aria-label="Send message"
          disabled={!canSend}
          className="flex size-8 shrink-0 press items-center justify-center rounded-lg bg-primary text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:bg-muted disabled:text-muted-foreground"
        >
          <ArrowUp className="size-4" />
        </button>
      </div>
    </form>
  );
}
