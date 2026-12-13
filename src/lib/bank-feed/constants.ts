export const CATEGORIES = [
  "Software Expense",
  "Office Supplies",
  "Travel & Meals",
  "Cloud Infrastructure",
  "Telecom & Internet",
  "Cost of Goods Sold",
  "Equipment Rental",
  "Utilities",
  "Owner Draw (Personal)",
  "Payroll: Wages & Salaries",
  "Payroll: Employer Taxes",
  "Payroll: Benefits & 401(k)",
  "Professional Services",
  "Uncategorized Expense",
] as const;

export const ACTION_TYPES = ["categorize", "match", "split"] as const;
export const ACCOUNT_TYPES = ["checking", "credit_card"] as const;
export const SYNC_STATUSES = ["synced", "incomplete_pull", "no_new_rows"] as const;

/** Persisted states only. In-flight states (syncing, undoing) belong to the client. */
export const READINESS = [
  "ready",
  "needs_choice",
  "missing_document",
  "waiting_on_client",
  "client_replied",
  "partial_qbo_match_pending",
  "cleared_in_qbo",
] as const;

export const QBO_CHECK_STATUSES = ["unconfirmed_timeout", "match_failed", "verified"] as const;
export const QBO_ENTRY_FIELDS = ["vendor", "category", "memo", "split_lines"] as const;
export const LOG_ACTORS = ["aqqrue_sync", "accountant", "qbo_api", "fault"] as const;

export const ERROR_STATUS = {
  INVALID_REQUEST: 400,
  NOT_FOUND: 404,
  INVALID_STATE: 409,
  DEMO_RESET: 409,
  MATCH_NOT_SELECTED: 422,
  REPORT_REQUIRED: 422,
  SPLIT_UNBALANCED: 422,
  STATE_UNREADABLE: 500,
  INTERNAL: 500,
} as const;

export const ERROR_CODES = Object.keys(ERROR_STATUS) as [
  keyof typeof ERROR_STATUS,
  ...(keyof typeof ERROR_STATUS)[],
];
