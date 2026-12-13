import { z } from "zod";
import {
  accountSchema,
  approvalRequestSchema,
  approvalResultSchema,
  askQuestionRequestSchema,
  clientSummarySchema,
  incomingMessagesSchema,
  pullResultSchema,
  readinessSchema,
  resetResultSchema,
  syncLogSchema,
  transactionSchema,
  undoResultSchema,
  updateTransactionRequestSchema,
} from "./contracts";

export interface Operation<
  Params extends z.ZodObject = z.ZodObject,
  Query extends z.ZodObject = z.ZodObject,
  Body extends z.ZodType = z.ZodType,
  Data extends z.ZodType = z.ZodType,
> {
  method: "GET" | "POST" | "PATCH";
  path: `/api/${string}`;
  summary: string;
  params: Params;
  query: Query;
  /** `z.undefined()` means the operation takes no body. */
  body: Body;
  data: Data;
  status: 200 | 201;
  /** Failure statuses this operation can return, besides 500. */
  errors: readonly (400 | 404 | 409 | 422)[];
}

const none = z.object({});
const noBody = z.undefined();
const clientParams = z.object({ clientId: z.string() });
const transactionParams = z.object({ transactionId: z.string() });

const define = <
  P extends z.ZodObject,
  Q extends z.ZodObject,
  B extends z.ZodType,
  D extends z.ZodType,
>(
  operation: Operation<P, Q, B, D>,
) => operation;

/** Every endpoint. Keys become operation ids, and so the generated function names. */
export const operations = {
  listClients: define({
    method: "GET",
    path: "/api/clients",
    summary: "List clients with live counts",
    params: none,
    query: none,
    body: noBody,
    data: z.array(clientSummarySchema),
    status: 200,
    errors: [],
  }),
  listAccounts: define({
    method: "GET",
    path: "/api/clients/{clientId}/accounts",
    summary: "List a client's accounts and their sync health",
    params: clientParams,
    query: none,
    body: noBody,
    data: z.array(accountSchema),
    status: 200,
    errors: [404],
  }),
  listTransactions: define({
    method: "GET",
    path: "/api/clients/{clientId}/transactions",
    summary: "List a client's transactions",
    params: clientParams,
    query: z.object({
      accountId: z.string().optional(),
      readiness: z.array(readinessSchema).optional(),
    }),
    body: noBody,
    data: z.array(transactionSchema),
    status: 200,
    errors: [400, 404],
  }),
  listSyncLogs: define({
    method: "GET",
    path: "/api/clients/{clientId}/sync-logs",
    summary: "List a client's activity, newest first (50 unless limit is set)",
    params: clientParams,
    query: z.object({ limit: z.coerce.number().int().min(1).max(200).optional() }),
    body: noBody,
    data: z.array(syncLogSchema),
    status: 200,
    errors: [400, 404],
  }),
  listIncomingMessages: define({
    method: "GET",
    path: "/api/messages/incoming",
    summary: "Poll for client messages newer than a cursor, across all clients",
    params: none,
    query: z.object({ after: z.string().optional() }),
    body: noBody,
    data: incomingMessagesSchema,
    status: 200,
    errors: [],
  }),
  getTransaction: define({
    method: "GET",
    path: "/api/transactions/{transactionId}",
    summary: "Get one transaction",
    params: transactionParams,
    query: none,
    body: noBody,
    data: transactionSchema,
    status: 200,
    errors: [404],
  }),
  updateTransaction: define({
    method: "PATCH",
    path: "/api/transactions/{transactionId}",
    summary: "Edit a transaction's proposal",
    params: transactionParams,
    query: none,
    body: updateTransactionRequestSchema,
    data: transactionSchema,
    status: 200,
    errors: [400, 404, 409],
  }),
  pullAccount: define({
    method: "POST",
    path: "/api/clients/{clientId}/accounts/{accountId}/pull",
    summary: "Pull the feed, adding only missing rows",
    params: z.object({ clientId: z.string(), accountId: z.string() }),
    query: none,
    body: noBody,
    data: pullResultSchema,
    status: 200,
    errors: [404, 409],
  }),
  approveTransactions: define({
    method: "POST",
    path: "/api/clients/{clientId}/approvals",
    summary: "Approve transactions and post them to QuickBooks",
    params: clientParams,
    query: none,
    body: approvalRequestSchema,
    data: approvalResultSchema,
    status: 200,
    errors: [400, 404, 409, 422],
  }),
  finishMatch: define({
    method: "POST",
    path: "/api/transactions/{transactionId}/finish-match",
    summary: "Match the bank row to the entry that already exists",
    params: transactionParams,
    query: none,
    body: noBody,
    data: transactionSchema,
    status: 200,
    errors: [404, 409],
  }),
  recheckTransaction: define({
    method: "POST",
    path: "/api/transactions/{transactionId}/recheck",
    summary: "Re-check a post QuickBooks never confirmed",
    params: transactionParams,
    query: none,
    body: noBody,
    data: transactionSchema,
    status: 200,
    errors: [404, 409],
  }),
  undoTransaction: define({
    method: "POST",
    path: "/api/transactions/{transactionId}/undo",
    summary: "Undo a cleared transaction",
    params: transactionParams,
    query: none,
    body: noBody,
    data: undoResultSchema,
    status: 200,
    errors: [404, 409],
  }),
  askClient: define({
    method: "POST",
    path: "/api/transactions/{transactionId}/questions",
    summary: "Message the client about a transaction; they reply a few seconds later",
    params: transactionParams,
    query: none,
    body: askQuestionRequestSchema,
    data: transactionSchema,
    status: 201,
    errors: [400, 404, 409],
  }),
  attachPayrollReport: define({
    method: "POST",
    path: "/api/transactions/{transactionId}/payroll-report",
    summary: "Attach the simulated payroll report",
    params: transactionParams,
    query: none,
    body: noBody,
    data: transactionSchema,
    status: 200,
    errors: [404, 409],
  }),
  simulateClientReply: define({
    method: "POST",
    path: "/api/demo/transactions/{transactionId}/client-reply",
    summary: "Make the client reply now instead of waiting",
    params: transactionParams,
    query: none,
    body: noBody,
    data: transactionSchema,
    status: 200,
    errors: [404, 409],
  }),
  resetDemo: define({
    method: "POST",
    path: "/api/demo/reset",
    summary: "Restore the original demo state",
    params: none,
    query: none,
    body: noBody,
    data: resetResultSchema,
    status: 200,
    errors: [],
  }),
};
