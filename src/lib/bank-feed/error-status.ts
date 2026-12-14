import { ErrorCode } from "./enums";

export const ERROR_STATUS = {
  [ErrorCode.InvalidRequest]: 400,
  [ErrorCode.NotFound]: 404,
  [ErrorCode.InvalidState]: 409,
  [ErrorCode.DemoReset]: 409,
  [ErrorCode.MatchNotSelected]: 422,
  [ErrorCode.ReportRequired]: 422,
  [ErrorCode.SplitUnbalanced]: 422,
  [ErrorCode.StateUnreadable]: 500,
  [ErrorCode.Internal]: 500,
} as const satisfies Record<ErrorCode, number>;

/** The server broke, rather than turning the request down. */
export const isServerError = (code: ErrorCode) => ERROR_STATUS[code] >= 500;
