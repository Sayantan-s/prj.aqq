"use client";

import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { ERROR_STATUS } from "@/lib/bank-feed/error-status";
import type { ApiFailure } from "./index";

declare module "@tanstack/react-query" {
  interface Register {
    defaultError: ApiFailure;
  }
}

function createQueryClient() {
  const queryClient: QueryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (attempts, failure) => attempts < 2 && ERROR_STATUS[failure.error.code] >= 500,
      },
    },
    // Any action can change rows, counts and logs together, so refresh whatever is on screen.
    // This runs on failure too: a 409 means our copy is out of date.
    mutationCache: new MutationCache({
      onSettled: () => void queryClient.invalidateQueries(),
    }),
  });
  return queryClient;
}

export function ApiProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
