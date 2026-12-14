import { AccountType, ActionType, Category, Readiness, SyncStatus } from "@/lib/bank-feed/enums";
import type { SeedClient } from "../types";

export const vanguard: SeedClient = {
  profile: {
    id: "vanguard",
    name: "Vanguard Media Studio",
    contactName: "Leo Vance (Producer)",
    modeLabel: "Choose Match · Client Input",
    description:
      "54 rows fully synced: Adobe CC open QBO match choices and $320 B&H Photo awaiting client confirmation.",
  },

  accounts: [
    {
      clientId: "vanguard",
      id: "checking",
      name: "Mercury Studio Checking",
      mask: "••8412",
      type: AccountType.Checking,
      qboForReviewCount: 30,
      pulledCount: 30,
      lastCheckedAt: "Just now",
      syncStatus: SyncStatus.Synced,
    },
    {
      clientId: "vanguard",
      id: "amex",
      name: "Amex Platinum Business",
      mask: "••2091",
      type: AccountType.CreditCard,
      qboForReviewCount: 24,
      pulledCount: 24,
      lastCheckedAt: "Just now",
      syncStatus: SyncStatus.Synced,
    },
  ],

  scenarios: [
    {
      id: "vg-adobe-match",
      clientId: "vanguard",
      accountId: "amex",
      date: "2026-12-08",
      bankDescription: "ADOBE *CREATIVE CLOUD SAN JOSE",
      cleanMerchant: "Adobe Creative Cloud",
      vendorName: "Adobe Inc.",
      amount: -599.0,
      selectedForBulk: false,
      userEdited: false,
      aiConfidence: 75,
      aiExplanation:
        "2 matching $599.00 Adobe entries exist in QuickBooks. Choose the right seat renewal entry.",
      proposedAction: ActionType.Match,
      proposedCategory: Category.SoftwareExpense,
      memo: "Team Creative Cloud licenses",
      readiness: Readiness.NeedsChoice,
      qboBankRowCleared: false,
      matchCandidates: [
        {
          id: "vg-cand-1",
          qboRef: "Expense #8701",
          vendor: "Adobe Inc.",
          date: "2026-12-08",
          amount: 599.0,
          memo: "Editing Suite — 10 seats",
          matchScore: 94,
          reasons: ["Exact $599.00 match", "Same-day Amex posting"],
        },
        {
          id: "vg-cand-2",
          qboRef: "Bill Payment #8655",
          vendor: "Adobe Inc.",
          date: "2026-12-01",
          amount: 599.0,
          memo: "Motion graphics add-on",
          matchScore: 57,
          reasons: ["Exact $599.00 match", "Dated 7 days earlier"],
        },
      ],
    },
    {
      id: "vg-bh-input",
      clientId: "vanguard",
      accountId: "checking",
      date: "2026-12-06",
      bankDescription: "B&H PHOTO VIDEO NYC #320",
      cleanMerchant: "B&H Photo Video",
      vendorName: "B&H Photo",
      amount: -320.0,
      selectedForBulk: false,
      userEdited: false,
      aiConfidence: 46,
      aiExplanation: "Confirm with Leo if this $320 purchase is studio gear or a personal lens.",
      proposedAction: ActionType.Categorize,
      proposedCategory: Category.Uncategorized,
      memo: "Ask Leo if business or personal",
      readiness: Readiness.MissingDocument,
      clientMessages: [],
      qboBankRowCleared: false,
    },
  ],

  routineTemplates: [
    {
      merchant: "Frame.io",
      description: "FRAME.IO CLOUD VIDEO",
      category: Category.SoftwareExpense,
      amount: -89.0,
      memo: "Dailies review",
    },
    {
      merchant: "Dropbox",
      description: "DROPBOX BUSINESS CA",
      category: Category.CloudInfrastructure,
      amount: -120.0,
      memo: "RAW footage archive",
    },
    {
      merchant: "Uber Business",
      description: "UBER *TRIP STUDIO",
      category: Category.TravelAndMeals,
      amount: -38.5,
      memo: "Location scout",
    },
  ],

  logs: [],
};
