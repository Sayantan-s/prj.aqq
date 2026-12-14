import { connection, type NextRequest } from "next/server";
import { z } from "zod";
import { ERROR_STATUS } from "@/lib/bank-feed/error-status";
import type { apiFailureSchema, apiSuccessSchema } from "@/lib/bank-feed/contracts";
import type { Operation } from "@/lib/bank-feed/operations";
import { ErrorCode } from "@/lib/bank-feed/enums";
import { ApiException } from "./errors";

type ApiFailure = z.output<typeof apiFailureSchema>;
type ApiSuccess = z.output<ReturnType<typeof apiSuccessSchema>>;

interface HandlerInput<O extends Operation> {
  params: z.output<O["params"]>;
  query: z.output<O["query"]>;
  body: z.output<O["body"]>;
}

type Handler<O extends Operation> = (
  input: HandlerInput<O>,
) => Promise<z.input<O["data"]>> | z.input<O["data"]>;

/** Binds a route to its contract: validates input, checks output, and builds the envelope. */
export function handleApi<O extends Operation>(operation: O, handler: Handler<O>) {
  return async (request: NextRequest, context: { params: Promise<z.input<O["params"]>> }) => {
    // Must come first: generating an id before this would happen during prerendering.
    await connection();
    const requestId = crypto.randomUUID();

    try {
      const input = {
        // Next.js passes no params to routes without dynamic segments.
        params: parse(operation.params, (await context.params) ?? {}),
        query: parse(operation.query, readQuery(operation.query, request.nextUrl.searchParams)),
        body: parse(operation.body, await readBody(operation.body, request)),
      } as HandlerInput<O>;
      // Parsing the result also strips server-only fields such as scripted faults.
      const data = operation.data.parse(await handler(input));
      return respond({ success: true, data, error: null, requestId }, operation.status);
    } catch (cause) {
      const failure =
        cause instanceof ApiException
          ? cause
          : new ApiException(ErrorCode.Internal, "Something went wrong. Please try again.");
      const status = ERROR_STATUS[failure.code];
      if (status >= 500) {
        console.error(`[api] ${operation.method} ${operation.path} requestId=${requestId}`, cause);
      }
      const { code, message, details } = failure;
      return respond(
        { success: false, data: null, error: { code, message, details }, requestId },
        status,
      );
    }
  };
}

function respond(envelope: ApiSuccess | ApiFailure, status: number) {
  return Response.json(envelope, {
    status,
    headers: { "Cache-Control": "no-store", "X-Request-Id": envelope.requestId },
  });
}

function parse(schema: z.ZodType, value: unknown) {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  throw new ApiException(
    ErrorCode.InvalidRequest,
    "The request is not valid.",
    result.error.issues.map((issue) => ({
      code: ErrorCode.InvalidRequest,
      message: issue.message,
      path: issue.path.join(".") || null,
      transactionId: null,
    })),
  );
}

function readQuery(schema: z.ZodObject, search: URLSearchParams) {
  const query: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(schema.shape)) {
    if (!search.has(key)) continue;
    const inner = field instanceof z.ZodOptional ? field.unwrap() : field;
    query[key] = inner instanceof z.ZodArray ? search.getAll(key) : search.get(key);
  }
  return query;
}

async function readBody(schema: z.ZodType, request: NextRequest) {
  if (schema instanceof z.ZodUndefined) return undefined;
  try {
    return await request.json();
  } catch {
    throw new ApiException(ErrorCode.InvalidRequest, "The request body must be valid JSON.");
  }
}
