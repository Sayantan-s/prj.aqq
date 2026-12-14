/*
 * Every fixed set of values the bank feed uses. Constant objects rather than TypeScript enums: the
 * values stay plain strings, so they match the generated API client's types and the stored JSON.
 */

type ValueOf<T> = T[keyof T];

export const Category = {
  SoftwareExpense: "Software Expense",
  OfficeSupplies: "Office Supplies",
  TravelAndMeals: "Travel & Meals",
  CloudInfrastructure: "Cloud Infrastructure",
  TelecomAndInternet: "Telecom & Internet",
  CostOfGoodsSold: "Cost of Goods Sold",
  EquipmentRental: "Equipment Rental",
  Utilities: "Utilities",
  OwnerDraw: "Owner Draw (Personal)",
  PayrollWages: "Payroll: Wages & Salaries",
  PayrollTaxes: "Payroll: Employer Taxes",
  PayrollBenefits: "Payroll: Benefits & 401(k)",
  ProfessionalServices: "Professional Services",
  Uncategorized: "Uncategorized Expense",
} as const;
export type Category = ValueOf<typeof Category>;

/** In the order the pickers show them. */
export const CATEGORIES = Object.values(Category);

export const ActionType = {
  Categorize: "categorize",
  Match: "match",
  Split: "split",
} as const;
export type ActionType = ValueOf<typeof ActionType>;

export const AccountType = {
  Checking: "checking",
  CreditCard: "credit_card",
} as const;
export type AccountType = ValueOf<typeof AccountType>;

export const SyncStatus = {
  Synced: "synced",
  IncompletePull: "incomplete_pull",
  NoNewRows: "no_new_rows",
} as const;
export type SyncStatus = ValueOf<typeof SyncStatus>;

/** Persisted states only. In-flight states belong to the browser: see `InFlightStatus`. */
export const Readiness = {
  Ready: "ready",
  NeedsChoice: "needs_choice",
  MissingDocument: "missing_document",
  WaitingOnClient: "waiting_on_client",
  ClientReplied: "client_replied",
  MatchPending: "partial_qbo_match_pending",
  Cleared: "cleared_in_qbo",
} as const;
export type Readiness = ValueOf<typeof Readiness>;

/** What a row shows while QuickBooks is being asked. Never stored or sent. */
export const InFlightStatus = {
  Syncing: "syncing_to_qbo",
  Undoing: "undoing_qbo",
} as const;
export type InFlightStatus = ValueOf<typeof InFlightStatus>;

export const QboCheckStatus = {
  UnconfirmedTimeout: "unconfirmed_timeout",
  MatchFailed: "match_failed",
  Verified: "verified",
} as const;
export type QboCheckStatus = ValueOf<typeof QboCheckStatus>;

export const QboEntryField = {
  Vendor: "vendor",
  Category: "category",
  Memo: "memo",
  SplitLines: "split_lines",
} as const;
export type QboEntryField = ValueOf<typeof QboEntryField>;

export const LogActor = {
  AqqrueSync: "aqqrue_sync",
  Accountant: "accountant",
  QboApi: "qbo_api",
  Fault: "fault",
} as const;
export type LogActor = ValueOf<typeof LogActor>;

export const MessageSender = {
  Accountant: "accountant",
  Client: "client",
} as const;
export type MessageSender = ValueOf<typeof MessageSender>;

/** Why QuickBooks' current state rules an undo out. */
export const UndoBlockReason = {
  Reconciled: "reconciled",
  PeriodClosed: "period_closed",
  Corrected: "corrected",
  EditedInQbo: "edited_in_qbo",
} as const;
export type UndoBlockReason = ValueOf<typeof UndoBlockReason>;

export const UndoOutcome = {
  Undone: "undone",
  Blocked: "blocked",
  EditedInQbo: "edited_in_qbo",
} as const;
export type UndoOutcome = ValueOf<typeof UndoOutcome>;

export const UndoEffect = {
  EntryVoided: "entry_voided",
  MatchRemoved: "match_removed",
} as const;
export type UndoEffect = ValueOf<typeof UndoEffect>;

export const CorrectionStatus = {
  Draft: "draft",
  Posted: "posted",
} as const;
export type CorrectionStatus = ValueOf<typeof CorrectionStatus>;

export const ApprovalOutcome = {
  Cleared: "cleared",
  MatchPending: "match_pending",
} as const;
export type ApprovalOutcome = ValueOf<typeof ApprovalOutcome>;

export const ErrorCode = {
  InvalidRequest: "INVALID_REQUEST",
  NotFound: "NOT_FOUND",
  InvalidState: "INVALID_STATE",
  DemoReset: "DEMO_RESET",
  MatchNotSelected: "MATCH_NOT_SELECTED",
  ReportRequired: "REPORT_REQUIRED",
  SplitUnbalanced: "SPLIT_UNBALANCED",
  StateUnreadable: "STATE_UNREADABLE",
  Internal: "INTERNAL",
} as const;
export type ErrorCode = ValueOf<typeof ErrorCode>;

/** Main views of the workspace, as the URL spells them. */
export const ViewMode = {
  Kanban: "kanban",
  Table: "table",
} as const;
export type ViewMode = ValueOf<typeof ViewMode>;

/** When an edit is saved: typing waits for a pause, a choice such as a category does not. */
export const SaveTiming = {
  Now: "now",
  AfterTyping: "after-typing",
} as const;
export type SaveTiming = ValueOf<typeof SaveTiming>;
