import {
  AccountType,
  ActionType,
  Category,
  MessageSender,
  Readiness,
  SyncStatus,
} from "@/lib/bank-feed/enums";
import type { SeedClient } from "../types";

export const solaris: SeedClient = {
  profile: {
    id: "solaris",
    name: "Solaris Clean Energy",
    contactName: "Tariq Al-Mansoor (Director)",
    modeLabel: "Client Input · Payroll Split",
    description:
      "45 rows fully synced: City Permit Desk awaiting client input and $18,900 ADP payroll split missing CSV.",
  },

  accounts: [
    {
      clientId: "solaris",
      id: "checking",
      name: "SVB CleanTech Checking",
      mask: "••3104",
      type: AccountType.Checking,
      qboForReviewCount: 25,
      pulledCount: 25,
      lastCheckedAt: "Just now",
      syncStatus: SyncStatus.Synced,
    },
    {
      clientId: "solaris",
      id: "visa",
      name: "Ramp Green Card",
      mask: "••9812",
      type: AccountType.CreditCard,
      qboForReviewCount: 20,
      pulledCount: 20,
      lastCheckedAt: "Just now",
      syncStatus: SyncStatus.Synced,
    },
  ],

  scenarios: [
    {
      id: "sl-permit-waiting",
      clientId: "solaris",
      accountId: "checking",
      date: "2026-12-07",
      bankDescription: "MUNICIPAL PERMIT DESK #950",
      cleanMerchant: "City Permit Desk",
      vendorName: "City Permit Office",
      amount: -950.0,
      selectedForBulk: false,
      userEdited: false,
      aiConfidence: 44,
      aiExplanation: "Asked Tariq which solar installation job ID this permit fee belongs to.",
      proposedAction: ActionType.Categorize,
      proposedCategory: Category.CostOfGoodsSold,
      memo: "Asked client 1 day ago",
      readiness: Readiness.WaitingOnClient,
      askedAgoLabel: "Sent 1d ago",
      clientMessages: [
        {
          id: "sl-msg-1",
          sender: MessageSender.Accountant,
          senderName: "You (Accountant)",
          timestamp: "Yesterday",
          text: "Hi Tariq — is this $950 municipal permit for the Fresno microgrid project?",
        },
      ],
      qboBankRowCleared: false,
    },
    {
      id: "sl-adp-split",
      clientId: "solaris",
      accountId: "checking",
      date: "2026-12-06",
      bankDescription: "ADP PAYROLL RUN 20941 ACH",
      cleanMerchant: "ADP Payroll",
      vendorName: "ADP",
      amount: -18900.0,
      selectedForBulk: false,
      userEdited: false,
      aiConfidence: 99,
      aiExplanation:
        "99% confident this is ADP field installer payroll; waiting on ADP CSV report.",
      proposedAction: ActionType.Split,
      proposedCategory: Category.PayrollWages,
      memo: "Biweekly field crew payroll",
      readiness: Readiness.MissingDocument,
      reportAttached: false,
      savedTask: {
        id: "task-adp-solaris",
        name: "ADP Field Crew Payroll Split",
        triggerDescription: "Runs on every ADP PAYROLL ACH debit for Solaris Clean Energy.",
        requiredDocument: "ADP Master Control CSV",
        instructions: [
          "1. Allocate installer wages to Payroll: Wages & Salaries",
          "2. Allocate employer FICA/workers comp to Payroll: Employer Taxes",
          "3. Allocate union benefits to Payroll: Benefits & 401(k)",
        ],
      },
      splitLines: [],
      qboBankRowCleared: false,
    },
  ],

  routineTemplates: [
    {
      merchant: "CED Greentech",
      description: "CED GREENTECH SOLAR",
      category: Category.CostOfGoodsSold,
      amount: -540.0,
      memo: "MC4 connectors",
    },
    {
      merchant: "Aurora Solar",
      description: "AURORA SOLAR DESIGN",
      category: Category.SoftwareExpense,
      amount: -259.0,
      memo: "CAD shade design",
    },
    {
      merchant: "Sunrun Fleet",
      description: "SHELL FLEET NAVIGATOR",
      category: Category.TravelAndMeals,
      amount: -112.0,
      memo: "Van fuel",
    },
  ],

  logs: [],
};
