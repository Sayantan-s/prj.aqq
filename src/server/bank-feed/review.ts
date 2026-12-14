import { toCents, type UpdateTransactionRequest } from "@/lib/bank-feed/contracts";
import { ActionType, Category, ErrorCode, LogActor, Readiness } from "@/lib/bank-feed/enums";
import { formatDollars } from "@/lib/bank-feed/money";
import { ApiException } from "../errors";
import { addLog } from "./activity-log";
import { invalidState, requireEditable, requireTransaction } from "./guards";
import { PAYROLL_RATIO, payrollFileName } from "./demo-script";
import type { StoredTransaction } from "./state";
import { store } from "./store";

/** Works out readiness after an edit. Confidence is deliberately not an input. */
function readinessAfterEdit(
  transaction: StoredTransaction,
  patch: UpdateTransactionRequest,
): Readiness {
  // A row in a client conversation stays there; approval checks its match and split itself.
  if (
    transaction.readiness === Readiness.WaitingOnClient ||
    transaction.readiness === Readiness.ClientReplied
  ) {
    return transaction.readiness;
  }
  if (transaction.proposedAction === ActionType.Match)
    return transaction.selectedMatchId ? Readiness.Ready : Readiness.NeedsChoice;

  if (transaction.proposedAction === ActionType.Split) {
    if (transaction.savedTask && !transaction.reportAttached) return Readiness.MissingDocument;
    if (transaction.readiness !== Readiness.MissingDocument) return Readiness.Ready;
    const explained = transaction.splitLines.every(
      (line) => line.category !== Category.Uncategorized,
    );
    return explained ? Readiness.Ready : Readiness.MissingDocument;
  }

  const uncategorized = transaction.proposedCategory === Category.Uncategorized;
  if (transaction.readiness === Readiness.NeedsChoice)
    return uncategorized ? Readiness.MissingDocument : Readiness.Ready;
  // Only choosing a category supplies the missing information; editing a memo does not.
  if (
    transaction.readiness === Readiness.MissingDocument &&
    patch.proposedCategory &&
    !uncategorized
  ) {
    return Readiness.Ready;
  }
  return transaction.readiness;
}

export function updateTransaction(id: string, patch: UpdateTransactionRequest) {
  return store.update((state) => {
    const transaction = requireTransaction(state, id);
    requireEditable(transaction);

    const { splitLines, selectedMatchId } = patch;
    if (selectedMatchId && !transaction.matchCandidates.some((c) => c.id === selectedMatchId)) {
      throw new ApiException(
        ErrorCode.InvalidRequest,
        "That match isn't one of this row's candidates.",
      );
    }

    transaction.proposedAction = patch.proposedAction ?? transaction.proposedAction;
    transaction.proposedCategory = patch.proposedCategory ?? transaction.proposedCategory;
    transaction.vendorName = patch.vendorName ?? transaction.vendorName;
    transaction.memo = patch.memo ?? transaction.memo;
    transaction.rememberRule = patch.rememberRule ?? transaction.rememberRule;
    if (selectedMatchId !== undefined) transaction.selectedMatchId = selectedMatchId;
    if (splitLines) {
      transaction.splitLines = splitLines.map((line) => ({
        ...line,
        id: line.id ?? crypto.randomUUID(),
      }));
    } else if (
      patch.proposedAction === ActionType.Split &&
      transaction.splitLines.length === 0 &&
      (!transaction.savedTask || transaction.reportAttached)
    ) {
      transaction.splitLines = [
        {
          id: crypto.randomUUID(),
          category: transaction.proposedCategory,
          memo: transaction.memo,
          amount: Math.abs(transaction.amount),
        },
      ];
    }

    const onlyRememberRule = Object.entries(patch).every(
      ([key, value]) => key === "rememberRule" || value === undefined,
    );
    if (!onlyRememberRule) transaction.userEdited = true;
    transaction.readiness = readinessAfterEdit(transaction, patch);
    return transaction;
  });
}

export function attachPayrollReport(id: string) {
  return store.update((state) => {
    const transaction = requireTransaction(state, id);
    requireEditable(transaction);
    if (!transaction.savedTask || transaction.proposedAction !== ActionType.Split) {
      throw invalidState("This row isn't a split with a saved payroll task.");
    }
    const total = toCents(Math.abs(transaction.amount));
    const wages = Math.round(total * PAYROLL_RATIO.wages);
    const taxes = Math.round(total * PAYROLL_RATIO.taxes);
    transaction.splitLines = [
      {
        id: `${id}-wages`,
        category: Category.PayrollWages,
        memo: "Gross employee wages",
        amount: wages / 100,
      },
      {
        id: `${id}-taxes`,
        category: Category.PayrollTaxes,
        memo: "FICA / FUTA / SUTA",
        amount: taxes / 100,
      },
      {
        id: `${id}-benefits`,
        category: Category.PayrollBenefits,
        memo: "401(k) match & health",
        amount: (total - wages - taxes) / 100,
      },
    ];
    transaction.reportAttached = true;
    transaction.reportFileName = payrollFileName(transaction.cleanMerchant);
    transaction.userEdited = true;
    transaction.readiness = Readiness.Ready;
    addLog(state, {
      clientId: transaction.clientId,
      actor: LogActor.AqqrueSync,
      title: `Saved Task Ran: ${transaction.savedTask.name}`,
      detail: `Parsed ${transaction.reportFileName} into 3 balanced lines totalling ${formatDollars(transaction.amount)}.`,
    });
    return transaction;
  });
}
