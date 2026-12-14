/*
 * The app's entry point to the API. Import from here, not from ./generated, so that the error
 * handling below is always installed.
 */
import { ErrorCode } from "@/lib/bank-feed/enums";
import { client } from "./generated/client.gen";
import type { ApiFailure } from "./generated/types.gen";

export * from "./generated/@tanstack/react-query.gen";
export type * from "./generated/types.gen";

export { useIncomingMessages } from "./use-incoming-messages";

/** For `select`, so a query returns the data rather than the envelope. */
export const unwrap = <T>(envelope: { data: T }): T => envelope.data;

// The server always sends an ApiFailure, but a dropped connection or a Next.js error page
// doesn't. Convert those too, so every failed call has the type the generated hooks promise.
client.interceptors.error.use((error, response): unknown => {
  if (isApiFailure(error) || (error instanceof Error && error.name === "AbortError")) return error;
  return {
    success: false,
    data: null,
    error: {
      code: ErrorCode.Internal,
      message: response
        ? "The server sent an unexpected response. Please try again."
        : "Couldn't reach the server. Check your connection and try again.",
      details: [],
    },
    requestId: response?.headers.get("X-Request-Id") ?? "unavailable",
  } satisfies ApiFailure;
});

export function isApiFailure(value: unknown): value is ApiFailure {
  return (
    typeof value === "object" &&
    value !== null &&
    "success" in value &&
    value.success === false &&
    "error" in value &&
    "requestId" in value
  );
}
