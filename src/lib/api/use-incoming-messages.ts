"use client";

import { type QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import { listIncomingMessages } from "./generated/sdk.gen";
import type { IncomingMessage, IncomingMessages } from "./index";

const POLL_MS = 2_000;
const queryKey = ["incoming-messages"] as const;
const NO_ONE: string[] = [];
const listeners = new Set<(message: IncomingMessage) => void>();

async function poll(queryClient: QueryClient, signal: AbortSignal) {
  const after = queryClient.getQueryData<IncomingMessages>(queryKey)?.cursor;
  const { data } = (await listIncomingMessages({ query: { after }, signal, throwOnError: true }))
    .data;

  if (data.messages.length > 0) {
    // The rows, counts and logs changed on the server too. Refresh them first, so whoever is
    // notified finds the reply on screen, and typing dots give way to it without a gap.
    await queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== queryKey[0] });
    // A cancelled poll is repeated with the same cursor, so it must not notify here too.
    signal.throwIfAborted();
    for (const message of data.messages) for (const notify of listeners) notify(message);
  }
  return data;
}

/**
 * Polls for client replies while mounted, and calls `onMessage` once for each new one, whichever
 * client it is from. Any number of components can use this; they share a single poll.
 * Polling pauses while the tab is hidden and catches up when it is visible again.
 * Returns the ids of transactions whose client is typing.
 */
export function useIncomingMessages(onMessage: (message: IncomingMessage) => void) {
  const queryClient = useQueryClient();
  const notify = useEffectEvent(onMessage);

  useEffect(() => {
    const listener = (message: IncomingMessage) => notify(message);
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }, []);

  const { data } = useQuery({
    queryKey,
    // The signal matters: a poll that is cancelled and repeated must not notify twice.
    queryFn: ({ signal }) => poll(queryClient, signal),
    refetchInterval: POLL_MS,
    staleTime: 0,
    gcTime: Infinity,
    retry: false,
  });
  return data?.typingTransactionIds ?? NO_ONE;
}
