import {
  AccountType,
  ActionType,
  Category,
  MessageSender,
  QboCheckStatus,
  Readiness,
  SyncStatus,
} from "@/lib/bank-feed/enums";
import type { SeedClient } from "../types";

export const cascade: SeedClient = {
  profile: {
    id: "cascade",
    name: "Cascade SaaS Co.",
    contactName: "Nina Morales (Head of Ops)",
    modeLabel: "Approve & Check · Reply Ready",
    description:
      "68 rows fully synced: AWS $4,820 QBO check unconfirmed timeout and Stripe Atlas client reply ready to resume.",
  },

  accounts: [
    {
      clientId: "cascade",
      id: "checking",
      name: "Brex Cash Account",
      mask: "••9301",
      type: AccountType.Checking,
      qboForReviewCount: 40,
      pulledCount: 40,
      lastCheckedAt: "2 mins ago",
      syncStatus: SyncStatus.Synced,
    },
    {
      clientId: "cascade",
      id: "visa",
      name: "Brex Card",
      mask: "••1477",
      type: AccountType.CreditCard,
      qboForReviewCount: 28,
      pulledCount: 28,
      lastCheckedAt: "2 mins ago",
      syncStatus: SyncStatus.Synced,
    },
  ],

  scenarios: [
    {
      id: "cs-aws-fault",
      clientId: "cascade",
      accountId: "visa",
      date: "2026-12-08",
      bankDescription: "AMAZON WEB SERVICES CLOUD",
      cleanMerchant: "AWS Cloud",
      vendorName: "Amazon Web Services",
      amount: -4820.0,
      selectedForBulk: false,
      userEdited: false,
      aiConfidence: 99,
      aiExplanation:
        "Posted QBO-EXP-#9411, but QuickBooks clearance check returned unconfirmed timeout.",
      proposedAction: ActionType.Categorize,
      proposedCategory: Category.CloudInfrastructure,
      memo: "Production EKS cluster",
      readiness: Readiness.MatchPending,
      qboEntryId: "QBO-EXP-#9411",
      qboBankRowCleared: false,
      qboCheckStatus: QboCheckStatus.UnconfirmedTimeout,
      qboSyncNote: "QBO-EXP-#9411 sent; awaiting clearance check confirmation.",
    },
    {
      id: "cs-stripe-replied",
      clientId: "cascade",
      accountId: "checking",
      date: "2026-12-07",
      bankDescription: "STRIPE ATLAS CORPORATE FILING",
      cleanMerchant: "Stripe Atlas",
      vendorName: "Stripe",
      amount: -500.0,
      selectedForBulk: false,
      userEdited: false,
      priorNote: "Delaware franchise filing vs legal incorporation.",
      aiConfidence: 59,
      aiExplanation: "Nina confirmed annual registered agent renewal — Professional Services.",
      proposedAction: ActionType.Categorize,
      proposedCategory: Category.ProfessionalServices,
      memo: "Client confirmed: annual registered agent fee",
      readiness: Readiness.ClientReplied,
      clientMessages: [
        {
          id: "cs-r-1",
          sender: MessageSender.Accountant,
          senderName: "You (Accountant)",
          timestamp: "4h ago",
          text: "Hi Nina — was this $500 Stripe Atlas debit for legal services or state filing?",
        },
        {
          id: "cs-r-2",
          sender: MessageSender.Client,
          senderName: "Nina Morales (Head of Ops)",
          timestamp: "18m ago",
          text: "Annual Delaware registered agent & filing service — Professional Services!",
        },
      ],
      qboBankRowCleared: false,
    },
  ],

  routineTemplates: [
    {
      merchant: "Linear",
      description: "LINEAR ORBIT INC CA",
      category: Category.SoftwareExpense,
      amount: -160.0,
      memo: "Product sprints",
    },
    {
      merchant: "GitHub",
      description: "GITHUB ENTERPRISE",
      category: Category.SoftwareExpense,
      amount: -210.0,
      memo: "Source control",
    },
    {
      merchant: "Snowflake",
      description: "SNOWFLAKE COMPUTING",
      category: Category.CloudInfrastructure,
      amount: -340.0,
      memo: "Analytics warehouse",
    },
  ],

  logs: [],
};
