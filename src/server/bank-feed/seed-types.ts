export type AccountId = string;

export type SyncHealthStatus = "synced" | "incomplete_pull" | "syncing" | "no_new_rows";

export interface BankAccount {
  id: AccountId;
  name: string;
  mask: string;
  type: "checking" | "credit_card";
  qboForReviewCount: number;
  aqqruePulledCount: number;
  lastCheckedAt: string;
  syncStatus: SyncHealthStatus;
  faultReason?: string;
}

export type TransactionActionType = "categorize" | "match" | "split";

export type ReadinessStatus =
  | "ready"
  | "needs_choice"
  | "missing_document"
  | "waiting_on_client"
  | "client_replied"
  | "syncing_to_qbo"
  | "cleared_in_qbo"
  | "partial_qbo_match_pending"
  | "undoing_qbo";

export interface MatchCandidate {
  id: string;
  qboRef: string;
  vendor: string;
  date: string;
  amount: number;
  memo: string;
  matchScore: number;
  reasons: string[];
}

export interface SplitLine {
  id: string;
  category: string;
  memo: string;
  amount: number;
}

export interface ClientMessage {
  id: string;
  sender: "accountant" | "client";
  senderName: string;
  timestamp: string;
  text: string;
}

export interface SavedTaskRule {
  id: string;
  name: string;
  triggerDescription: string;
  requiredDocument: string;
  instructions: string[];
}

export interface BankTransaction {
  id: string;
  clientId: string;
  accountId: AccountId;
  date: string;
  bankDescription: string;
  cleanMerchant: string;
  vendorName: string;
  amount: number; // negative for outflow
  selectedForBulk: boolean;
  userEdited: boolean;
  priorNote?: string;

  // Aqqrue AI proposal
  aiConfidence: number; // 0-100
  aiExplanation: string;
  proposedAction: TransactionActionType;
  proposedCategory: string;
  memo: string;
  rememberRule?: boolean;

  // Readiness vs Confidence
  readiness: ReadinessStatus;

  // Match-specific
  matchCandidates?: MatchCandidate[];
  selectedMatchId?: string;

  // Split / Saved Task specific
  savedTask?: SavedTaskRule;
  reportAttached?: boolean;
  reportFileName?: string;
  splitLines?: SplitLine[];

  // Client communication
  clientMessages?: ClientMessage[];
  askedAgoLabel?: string;

  // QBO Sync & Fault state
  qboEntryId?: string;
  qboBankRowCleared: boolean;
  qboCheckStatus?: "unconfirmed_timeout" | "match_failed" | "verified";
  qboSyncNote?: string;
  faultTriggerOnApprove?: "partial_match_fail";
  /** Someone changed the entry inside QuickBooks after it was posted. */
  editedInQbo?: { by: string; agoLabel: string; proposedCategory?: string; memo?: string };
  /** End date of the reconciled statement that includes the entry. */
  reconciledThrough?: string;
}

export interface ClientProfile {
  id: string;
  name: string;
  contactName: string;
  modeLabel: string;
  description: string;
  /** Books are closed up to and including this date. */
  closedThrough?: string;
}

export interface SyncEventLog {
  id: string;
  timestamp: string;
  clientId: string;
  actor: "aqqrue_sync" | "accountant" | "qbo_api" | "fault";
  title: string;
  detail: string;
}
