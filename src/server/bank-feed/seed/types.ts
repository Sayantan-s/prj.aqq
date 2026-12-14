import type { SyncLog, Transaction } from "@/lib/bank-feed/contracts";
import type {
  AccountType,
  ActionType,
  Category,
  QboCheckStatus,
  Readiness,
  SyncStatus,
} from "@/lib/bank-feed/enums";

/*
 * How seed data is written down, before it is turned into stored state. Times are labels such as
 * "2 mins ago", and anything that doesn't apply to a row is left out.
 */

/** Scripted problems the demo can run into. */
export const InjectedFault = {
  PartialMatchFail: "partial_match_fail",
} as const;
export type InjectedFault = (typeof InjectedFault)[keyof typeof InjectedFault];

export interface SeedAccount {
  clientId: string;
  id: string;
  name: string;
  mask: string;
  type: AccountType;
  qboForReviewCount: number;
  /** Routine rows are generated until the account has this many. */
  pulledCount: number;
  lastCheckedAt: string;
  syncStatus: SyncStatus;
  faultReason?: string;
}

export interface SeedTransaction {
  id: string;
  clientId: string;
  accountId: string;
  date: string;
  bankDescription: string;
  cleanMerchant: string;
  vendorName: string;
  /** Negative for outflow. */
  amount: number;
  selectedForBulk: boolean;
  userEdited: boolean;
  priorNote?: string;

  /** 0 to 100. Says nothing about readiness. */
  aiConfidence: number;
  aiExplanation: string;
  proposedAction: ActionType;
  proposedCategory: Category;
  memo: string;
  rememberRule?: boolean;
  readiness: Readiness;

  matchCandidates?: Transaction["matchCandidates"];
  selectedMatchId?: string;

  savedTask?: NonNullable<Transaction["savedTask"]>;
  reportAttached?: boolean;
  reportFileName?: string;
  splitLines?: Transaction["splitLines"];

  clientMessages?: Transaction["clientMessages"];
  askedAgoLabel?: string;

  qboEntryId?: string;
  qboBankRowCleared: boolean;
  qboCheckStatus?: QboCheckStatus;
  qboSyncNote?: string;
  faultTriggerOnApprove?: InjectedFault;
  /** Someone changed the entry inside QuickBooks after it was posted. */
  editedInQbo?: { by: string; agoLabel: string; proposedCategory?: Category; memo?: string };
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

/** A recurring charge, repeated to fill an account up to its pulled count. */
export interface RoutineTemplate {
  merchant: string;
  description: string;
  category: Category;
  amount: number;
  memo: string;
}

export type SeedLog = SyncLog;

/** Everything the demo starts with for one client. */
export interface SeedClient {
  profile: ClientProfile;
  accounts: SeedAccount[];
  /** The rows that tell a story. Routine rows are generated around them. */
  scenarios: SeedTransaction[];
  /** Rows a pull retry recovers, by account id. Accounts with a gap and none get generated ones. */
  missingRows?: Record<string, SeedTransaction[]>;
  routineTemplates: RoutineTemplate[];
  logs: SeedLog[];
}
