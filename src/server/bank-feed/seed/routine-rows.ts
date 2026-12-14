import { ActionType, Readiness } from "@/lib/bank-feed/enums";
import { isIncomplete, missingRowCount } from "@/lib/bank-feed/account";
import type { RoutineTemplate, SeedAccount, SeedClient, SeedTransaction } from "./types";

/** These many of an account's routine rows start ticked for bulk approval. */
const SUGGESTED_PER_ACCOUNT = 8;

function routineRow(
  account: SeedAccount,
  template: RoutineTemplate,
  details: Pick<
    SeedTransaction,
    "id" | "date" | "bankDescription" | "cleanMerchant" | "aiConfidence" | "aiExplanation"
  > &
    Partial<SeedTransaction>,
): SeedTransaction {
  return {
    clientId: account.clientId,
    accountId: account.id,
    vendorName: template.merchant,
    amount: template.amount,
    selectedForBulk: false,
    userEdited: false,
    proposedAction: ActionType.Categorize,
    proposedCategory: template.category,
    memo: template.memo,
    rememberRule: true,
    readiness: Readiness.Ready,
    qboBankRowCleared: false,
    ...details,
  };
}

/** Fills each account up to its pulled count with recurring charges. */
export function buildRoutineRows({ accounts, scenarios, routineTemplates }: SeedClient) {
  return accounts.flatMap((account) => {
    const scenarioCount = scenarios.filter((row) => row.accountId === account.id).length;
    const needed = Math.max(0, account.pulledCount - scenarioCount);

    return Array.from({ length: needed }, (_, i) => {
      const template = routineTemplates[i % routineTemplates.length];
      const day = String(Math.max(1, 28 - (i % 26))).padStart(2, "0");
      const cents = ((i * 7) % 19) * 0.25;
      return routineRow(account, template, {
        id: `${account.clientId}-${account.id}-r-${i + 1}`,
        date: `2026-11-${day}`,
        bankDescription: `${template.description} #${100 + i}`,
        cleanMerchant: `${template.merchant} (#${i + 1})`,
        amount: Number((template.amount - cents).toFixed(2)),
        selectedForBulk: i < SUGGESTED_PER_ACCOUNT,
        aiConfidence: 95 + (i % 5),
        aiExplanation: `Historical vendor rule match for ${template.merchant} (${template.category}).`,
      });
    });
  });
}

/** The rows an account's first pull dropped: its scripted ones, or enough to close the gap. */
export function buildMissingRows(client: SeedClient, accountId: string): SeedTransaction[] {
  const scripted = client.missingRows?.[accountId];
  if (scripted) return scripted;
  const account = client.accounts.find((a) => a.id === accountId);
  if (!account) return [];

  const { pulledCount, qboForReviewCount } = account;
  const gap = isIncomplete(account)
    ? missingRowCount({ qboForReviewCount, aqqruePulledCount: pulledCount })
    : 0;
  return Array.from({ length: gap }, (_, i) => {
    const template = client.routineTemplates[i % client.routineTemplates.length];
    return routineRow(account, template, {
      id: `${account.clientId}-${account.id}-missing-${i + 1}`,
      date: "2026-12-09",
      bankDescription: `${template.description} RECOVERED #${i + 1}`,
      cleanMerchant: `${template.merchant} (Recovered #${i + 1})`,
      memo: `${template.memo} (recovered)`,
      aiConfidence: 97,
      aiExplanation: `Recovered row ${pulledCount + i + 1}/${qboForReviewCount} after pull retry.`,
    });
  });
}
