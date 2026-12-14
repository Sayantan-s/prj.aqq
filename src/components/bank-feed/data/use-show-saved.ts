"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  type ListTransactionsResponse,
  listTransactionsQueryKey,
  type Transaction,
} from "@/lib/api";

/** Shows a response straight away instead of waiting for the refresh that follows it. */
export function useShowSaved() {
  const queryClient = useQueryClient();
  return (...saved: Transaction[]) => {
    const byId = new Map(saved.map((transaction) => [transaction.id, transaction]));
    for (const clientId of new Set(saved.map((transaction) => transaction.clientId))) {
      queryClient.setQueryData<ListTransactionsResponse>(
        listTransactionsQueryKey({ path: { clientId } }),
        (envelope) =>
          envelope && { ...envelope, data: envelope.data.map((t) => byId.get(t.id) ?? t) },
      );
    }
  };
}
