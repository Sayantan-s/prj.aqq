import type { ErrorDetail } from "@/lib/bank-feed/contracts";
import type { ErrorCode } from "@/lib/bank-feed/enums";

/** A failure that is safe to show to the accountant. */
export class ApiException extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details: ErrorDetail[] = [],
  ) {
    super(message);
    this.name = "ApiException";
  }
}
