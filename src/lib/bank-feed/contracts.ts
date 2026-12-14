import { z } from "zod";
import {
  ACCOUNT_TYPES,
  ACTION_TYPES,
  CATEGORIES,
  ERROR_CODES,
  LOG_ACTORS,
  QBO_CHECK_STATUSES,
  QBO_ENTRY_FIELDS,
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
      accountCount: count,
      incompleteAccountCount: count,
      matchChoiceCount: count,
      qboFaultCount: count,
      clearedCount: count,
      needsInputCount: count.describe("Waiting on the client, or still to be asked"),
      waitingCount: count.describe("The part of needsInputCount already asked"),
      unreadReplyCount: count,
      correctionDraftCount: count.describe("Corrections waiting for approval"),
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

export const qboChangeSchema = z
  .object({
    field: z.enum(QBO_ENTRY_FIELDS),
    posted: z.string().describe("What Aqqrue posted"),
    current: z.string().describe("What QuickBooks has now"),
  })
  .meta({ id: "QboChange" });

export const undoBlockSchema = z
  .discriminatedUnion("reason", [
    z.object({ reason: z.literal("reconciled"), statementEndDate: z.iso.date() }),
    z.object({ reason: z.literal("period_closed"), closedThrough: z.iso.date() }),
    z.object({ reason: z.literal("corrected"), entryId: z.string() }),
    z.object({
      reason: z.literal("edited_in_qbo"),
      syncToken: z.string().describe("The QuickBooks version these changes were read from"),
      editedBy: z.string(),
      editedAt: timestamp,
      changes: z.array(qboChangeSchema),
    }),
  ])
  .meta({ id: "UndoBlock" });

export const correctionSchema = z
  .object({
    status: z.enum(["draft", "posted"]),
    date: z.iso.date().describe("Always in an open period"),
    fromCategory: categorySchema,
    toCategory: categorySchema,
    memo: z.string(),
    amount: money.min(0),
    qboEntryId: z.string().nullable(),
  })
  .meta({ id: "Correction" });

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
    undoBlock: undoBlockSchema
      .nullable()
      .describe("Why the last undo stopped. Null until one is tried and stopped"),
    correction: correctionSchema
      .nullable()
      .describe("A journal entry that moves the amount to another category in an open period"),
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

export const undoRequestSchema = z
  .strictObject({
    overwriteSyncToken: z
      .string()
      .optional()
      .describe("Undo despite edits made in QuickBooks, but only this version of them"),
  })
  .meta({ id: "UndoRequest" });

export const acceptQboVersionRequestSchema = z
  .strictObject({ syncToken: z.string() })
  .meta({ id: "AcceptQboVersionRequest" });

export const correctionRequestSchema = z
  .strictObject({ toCategory: categorySchema, memo: z.string().max(500) })
  .meta({ id: "CorrectionRequest" });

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
    typingTransactionIds: z.array(z.string()).describe("Rows whose client is typing a reply now"),
  })
  .meta({ id: "IncomingMessages" });

export const conversationSchema = z
  .object({
    transactionId: z.string(),
    clientId: z.string(),
    clientName: z.string(),
    contactName: z.string(),
    merchant: z.string(),
    amount: money,
    date: z.iso.date(),
    readiness: readinessSchema,
    proposedAction: actionTypeSchema,
    proposedCategory: categorySchema,
    messages: z.array(clientMessageSchema).describe("Oldest first; empty until someone writes"),
    unreadCount: count.describe("Client messages the accountant hasn't opened"),
  })
  .meta({ id: "Conversation" });

export const undoResultSchema = z
  .object({
    outcome: z.enum(["undone", "blocked", "edited_in_qbo"]),
    effect: z.enum(["entry_voided", "match_removed"]).nullable().describe("Null unless undone"),
    transaction: transactionSchema.describe("`undoBlock` holds the reason when it wasn't undone"),
  })
  .meta({ id: "UndoResult" });

export const acceptQboVersionResultSchema = z
  .object({
    accepted: z.boolean().describe("False if QuickBooks changed again; `undoBlock` is refreshed"),
    transaction: transactionSchema,
  })
  .meta({ id: "AcceptQboVersionResult" });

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
export type Conversation = z.output<typeof conversationSchema>;
export type SyncLog = z.output<typeof syncLogSchema>;
export type UndoBlock = z.output<typeof undoBlockSchema>;
export type QboChange = z.output<typeof qboChangeSchema>;
export type UpdateTransactionRequest = z.output<typeof updateTransactionRequestSchema>;
