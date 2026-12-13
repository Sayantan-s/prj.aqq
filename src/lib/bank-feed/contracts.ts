import { z } from "zod";
import {
  ACCOUNT_TYPES,
  ACTION_TYPES,
  CATEGORIES,
  ERROR_CODES,
  LOG_ACTORS,
  QBO_CHECK_STATUSES,
  READINESS,
  SYNC_STATUSES,
} from "./constants";

/*
 * Single source of truth for the API's shapes. The server validates with these schemas, and
 * `yarn codegen` turns them into the OpenAPI spec and the typed client.
 * `.meta({ id })` names the schema in the spec, and so the generated type.
 */

export const toCents = (amount: number) => Math.round(amount * 100);

const hasCentPrecision = (amount: number) => Math.abs(amount * 100 - toCents(amount)) < 1e-6;
const money = z.number().refine(hasCentPrecision, "Use at most 2 decimal places");
const count = z.int().min(0);
const timestamp = z.iso.datetime();

export const categorySchema = z.enum(CATEGORIES).meta({ id: "Category" });
export const actionTypeSchema = z.enum(ACTION_TYPES).meta({ id: "ActionType" });
export const readinessSchema = z.enum(READINESS).meta({ id: "Readiness" });
export const errorCodeSchema = z.enum(ERROR_CODES).meta({ id: "ErrorCode" });

export const clientSummarySchema = z
  .object({
    id: z.string(),
    name: z.string(),
    contactName: z.string(),
    modeLabel: z.string(),
    description: z.string(),
    stats: z.object({
      pulledCount: count,
      qboForReviewCount: count,
      incompleteAccountCount: count,
      matchChoiceCount: count,
      qboFaultCount: count,
      needsInputCount: count,
      unreadReplyCount: count,
    }),
    nextReplyTransactionId: z.string().nullable(),
  })
  .meta({ id: "ClientSummary" });

export const accountSchema = z
  .object({
    id: z.string().describe("Unique within its client only"),
    clientId: z.string(),
    name: z.string(),
    mask: z.string(),
    type: z.enum(ACCOUNT_TYPES),
    qboForReviewCount: count,
    aqqruePulledCount: count,
    lastCheckedAt: timestamp,
    syncStatus: z.enum(SYNC_STATUSES),
    faultReason: z.string().nullable(),
  })
  .meta({ id: "Account" });

export const matchCandidateSchema = z
  .object({
    id: z.string(),
    qboRef: z.string(),
    vendor: z.string(),
    date: z.iso.date(),
    amount: money,
    memo: z.string(),
    matchScore: z.number(),
    reasons: z.array(z.string()),
  })
  .meta({ id: "MatchCandidate" });

export const splitLineSchema = z
  .object({
    id: z.string(),
    category: categorySchema,
    memo: z.string(),
    amount: money,
  })
  .meta({ id: "SplitLine" });

export const clientMessageSchema = z
  .object({
    id: z.string(),
    sender: z.enum(["accountant", "client"]),
    senderName: z.string(),
    timestamp,
    text: z.string(),
  })
  .meta({ id: "ClientMessage" });

export const savedTaskSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    triggerDescription: z.string(),
    requiredDocument: z.string(),
    instructions: z.array(z.string()),
  })
  .meta({ id: "SavedTask" });

export const transactionSchema = z
  .object({
    id: z.string(),
    clientId: z.string(),
    accountId: z.string(),
    date: z.iso.date(),
    bankDescription: z.string(),
    cleanMerchant: z.string(),
    vendorName: z.string(),
    amount: money.describe("Dollars; negative means outflow"),
    userEdited: z.boolean(),
    priorNote: z.string().nullable(),
    suggestedForBulk: z.boolean().describe("Starting selection; the client owns what is ticked"),
    aiConfidence: z.number().min(0).max(100).describe("Never used to decide readiness"),
    aiExplanation: z.string(),
    readiness: readinessSchema,
    proposedAction: actionTypeSchema,
    proposedCategory: categorySchema,
    memo: z.string(),
    rememberRule: z.boolean(),
    matchCandidates: z.array(matchCandidateSchema),
    selectedMatchId: z.string().nullable(),
    savedTask: savedTaskSchema.nullable(),
    reportAttached: z.boolean(),
    reportFileName: z.string().nullable(),
    splitLines: z.array(splitLineSchema),
    clientMessages: z.array(clientMessageSchema),
    askedAt: timestamp.nullable(),
    qboEntryId: z.string().nullable(),
    qboBankRowCleared: z.boolean(),
    qboCheckStatus: z.enum(QBO_CHECK_STATUSES).nullable(),
    qboSyncNote: z.string().nullable(),
  })
  .meta({ id: "Transaction" });

export const syncLogSchema = z
  .object({
    id: z.string(),
    clientId: z.string(),
    timestamp,
    actor: z.enum(LOG_ACTORS),
    title: z.string(),
    detail: z.string(),
  })
  .meta({ id: "SyncLog" });

// ---- Requests ----

export const updateTransactionRequestSchema = z
  .strictObject({
    proposedAction: actionTypeSchema.optional(),
    proposedCategory: categorySchema.optional(),
    vendorName: z.string().min(1).max(200).optional(),
    memo: z.string().max(500).optional(),
    rememberRule: z.boolean().optional(),
    selectedMatchId: z.string().nullable().optional(),
    splitLines: z
      .array(
        z.strictObject({
          id: z.string().min(1).optional(),
          category: categorySchema,
          memo: z.string().max(500),
          amount: money.min(0),
        }),
      )
      .max(50)
      .optional()
      .describe("Replaces all existing lines"),
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: "Send at least one field to change",
  })
  .meta({ id: "UpdateTransactionRequest", minProperties: 1 });

export const approvalRequestSchema = z
  .strictObject({
    transactionIds: z
      .array(z.string())
      .min(1)
      .max(500)
      .refine((ids) => new Set(ids).size === ids.length, "Ids must be unique"),
  })
  .meta({ id: "ApprovalRequest" });

export const askQuestionRequestSchema = z
  .strictObject({ text: z.string().trim().min(1).max(1000) })
  .meta({ id: "AskQuestionRequest" });

// ---- Response data ----

export const pullResultSchema = z
  .object({ account: accountSchema, recoveredTransactions: z.array(transactionSchema) })
  .meta({ id: "PullResult" });

export const approvalResultSchema = z
  .object({
    clearedCount: count,
    matchPendingCount: count,
    results: z.array(
      z.object({
        transactionId: z.string(),
        outcome: z.enum(["cleared", "match_pending"]),
        transaction: transactionSchema,
      }),
    ),
  })
  .meta({ id: "ApprovalResult" });

export const incomingMessageSchema = z
  .object({
    clientId: z.string(),
    clientName: z.string(),
    transactionId: z.string(),
    merchant: z.string(),
    message: clientMessageSchema,
  })
  .meta({ id: "IncomingMessage" });

export const incomingMessagesSchema = z
  .object({
    cursor: z.string().describe("Send as `after` on the next poll"),
    messages: z.array(incomingMessageSchema).describe("Oldest first"),
  })
  .meta({ id: "IncomingMessages" });

export const undoResultSchema = z
  .object({ transaction: transactionSchema, effect: z.enum(["entry_voided", "match_removed"]) })
  .meta({ id: "UndoResult" });

export const resetResultSchema = z
  .object({
    seedId: z.string(),
    seededAt: timestamp,
    counts: z.object({
      clients: count,
      accounts: count,
      transactions: count,
      logs: count,
    }),
  })
  .meta({ id: "ResetResult" });

// ---- Envelope ----

export const errorDetailSchema = z
  .object({
    code: errorCodeSchema,
    message: z.string(),
    path: z.string().nullable(),
    transactionId: z.string().nullable(),
  })
  .meta({ id: "ErrorDetail" });

export const apiErrorSchema = z
  .object({
    code: errorCodeSchema,
    message: z.string(),
    details: z.array(errorDetailSchema),
  })
  .meta({ id: "ApiError" });

export const apiFailureSchema = z
  .object({
    success: z.literal(false),
    data: z.null(),
    error: apiErrorSchema,
    requestId: z.string(),
  })
  .meta({ id: "ApiFailure" });

export const apiSuccessSchema = <T extends z.ZodType>(data: T) =>
  z.object({ success: z.literal(true), data, error: z.null(), requestId: z.string() });

export type Category = z.output<typeof categorySchema>;
export type Readiness = z.output<typeof readinessSchema>;
export type ErrorCode = z.output<typeof errorCodeSchema>;
export type ErrorDetail = z.output<typeof errorDetailSchema>;
export type ClientSummary = z.output<typeof clientSummarySchema>;
export type Account = z.output<typeof accountSchema>;
export type Transaction = z.output<typeof transactionSchema>;
export type ClientMessage = z.output<typeof clientMessageSchema>;
export type IncomingMessage = z.output<typeof incomingMessageSchema>;
export type SyncLog = z.output<typeof syncLogSchema>;
export type UpdateTransactionRequest = z.output<typeof updateTransactionRequestSchema>;
