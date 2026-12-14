import { Category, MessageSender } from "@/lib/bank-feed/enums";

/** Simulated QuickBooks response times, in milliseconds. */
export const LATENCY_MS = { pull: 2000, approve: 1500, undo: 1300, finishMatch: 800, recheck: 650 };

/** How long the client takes to answer, picked at random within this range. */
const REPLY_DELAY_MS = { min: 4_000, max: 9_000 };

/** The client shows as typing for this long before the reply lands. Longer than one poll. */
export const TYPING_MS = 3_500;

export const replyDelay = () =>
  REPLY_DELAY_MS.min + Math.random() * (REPLY_DELAY_MS.max - REPLY_DELAY_MS.min);

/** Benefits take whatever is left, so the lines always add up. */
export const PAYROLL_RATIO = { wages: 0.7034, taxes: 0.2138 };

export function payrollFileName(merchant: string) {
  const name = merchant.toLowerCase();
  if (name.includes("rippling")) return "rippling_payroll_dec_journal.csv";
  if (name.includes("adp")) return "adp_master_control_dec.csv";
  return "gusto_payroll_dec_1_15.csv";
}

interface ScriptedReply {
  text: string;
  /** Absent when the reply doesn't explain the charge. */
  suggestion?: { category: Category; memo: string };
}

const DEFAULT_REPLY: ScriptedReply = {
  text: "Office supplies — printer paper and shipping labels for the lab!",
  suggestion: {
    category: Category.OfficeSupplies,
    memo: "Client confirmed: printer paper & labels",
  },
};

const REPLIES = new Map<string, ScriptedReply>([
  [
    "ks-venmo-410",
    {
      text: "That $410 Venmo was for temporary weekend catering labor.",
      suggestion: {
        category: Category.ProfessionalServices,
        memo: "Client confirmed: weekend catering labor",
      },
    },
  ],
  [
    "ns-wire-9912",
    {
      text: "Uploaded freight broker invoice #9912 — it was emergency carrier dispatch.",
      suggestion: {
        category: Category.CostOfGoodsSold,
        memo: "Client confirmed: emergency freight dispatch (#9912)",
      },
    },
  ],
  [
    "hb-zelle-waiting",
    {
      text: "That $185 Zelle went to Precision Crown Lab for rush zirconia work.",
      suggestion: {
        category: Category.ProfessionalServices,
        memo: "Client confirmed: Precision Crown Lab",
      },
    },
  ],
  [
    "sm-customs-waiting",
    {
      text: "Customs entry #780 belongs to Laredo Cold Shipment #902 (COGS).",
      suggestion: {
        category: Category.CostOfGoodsSold,
        memo: "Client confirmed: Shipment #902 customs",
      },
    },
  ],
  [
    "sl-permit-waiting",
    {
      text: "Yes, that $950 city permit is for the Fresno microgrid job (COGS).",
      suggestion: {
        category: Category.CostOfGoodsSold,
        memo: "Client confirmed: Fresno microgrid permit",
      },
    },
  ],
]);

const PAYROLL_REPLY: ScriptedReply = {
  text: "That's our regular payroll run. I'll ask HR to send the report over.",
};

const FOLLOW_UP_REPLY: ScriptedReply = {
  text: "Nothing to add from my side. Go ahead with what I sent earlier!",
};

export function scriptedReply(row: {
  id: string;
  savedTask: object | null;
  clientMessages: { sender: MessageSender }[];
}) {
  if (row.clientMessages.some((m) => m.sender === MessageSender.Client)) return FOLLOW_UP_REPLY;
  if (row.savedTask) return PAYROLL_REPLY;
  return REPLIES.get(row.id) ?? DEFAULT_REPLY;
}
