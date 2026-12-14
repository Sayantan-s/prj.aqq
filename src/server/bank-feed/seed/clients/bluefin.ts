import {
  AccountType,
  ActionType,
  Category,
  QboCheckStatus,
  Readiness,
  SyncStatus,
} from "@/lib/bank-feed/enums";
import type { SeedClient } from "../types";

export const bluefin: SeedClient = {
  profile: {
    id: "bluefin",
    name: "Bluefin E-Commerce",
    contactName: "Chloe Bennett (Founder)",
    modeLabel: "Approve & Check · Clean Batch",
    description:
      "92 rows fully synced: Shopify Capital $612 approve & check failure plus 91 routine fulfillment rows.",
  },

  accounts: [
    {
      clientId: "bluefin",
      id: "checking",
      name: "Mercury Fulfillment Checking",
      mask: "••5567",
      type: AccountType.Checking,
      qboForReviewCount: 50,
      pulledCount: 50,
      lastCheckedAt: "3 mins ago",
      syncStatus: SyncStatus.Synced,
    },
    {
      clientId: "bluefin",
      id: "visa",
      name: "Chase Ink Preferred",
      mask: "••7742",
      type: AccountType.CreditCard,
      qboForReviewCount: 42,
      pulledCount: 42,
      lastCheckedAt: "3 mins ago",
      syncStatus: SyncStatus.Synced,
    },
  ],

  scenarios: [
    {
      id: "bf-shopify-fault",
      clientId: "bluefin",
      accountId: "checking",
      date: "2026-12-08",
      bankDescription: "SHOPIFY CAPITAL FEE #9502",
      cleanMerchant: "Shopify Capital Fee",
      vendorName: "Shopify Inc.",
      amount: -612.0,
      selectedForBulk: false,
      userEdited: false,
      aiConfidence: 96,
      aiExplanation: "Created QBO-EXP-#9502, but bank-feed match failed to clear in For Review.",
      proposedAction: ActionType.Categorize,
      proposedCategory: Category.ProfessionalServices,
      memo: "Merchant advance fee",
      readiness: Readiness.MatchPending,
      qboEntryId: "QBO-EXP-#9502",
      qboBankRowCleared: false,
      qboCheckStatus: QboCheckStatus.MatchFailed,
      qboSyncNote: "QBO-EXP-#9502 created, bank-feed match failed.",
    },
  ],

  routineTemplates: [
    {
      merchant: "ShipBob",
      description: "SHIPBOB FULFILLMENT",
      category: Category.CostOfGoodsSold,
      amount: -265.0,
      memo: "3PL pick & pack",
    },
    {
      merchant: "Klaviyo",
      description: "KLAVIYO INC BOSTON MA",
      category: Category.SoftwareExpense,
      amount: -195.0,
      memo: "Email retention",
    },
    {
      merchant: "Gorgias",
      description: "GORGIAS HELPDESK",
      category: Category.SoftwareExpense,
      amount: -90.0,
      memo: "Support tickets",
    },
  ],

  logs: [],
};
