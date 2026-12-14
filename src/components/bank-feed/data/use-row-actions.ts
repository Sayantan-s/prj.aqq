"use client";

import { useMutation } from "@tanstack/react-query";
import {
  acceptQboVersionMutation,
  approveCorrectionMutation,
  attachPayrollReportMutation,
  type CorrectionRequest,
  discardCorrectionMutation,
  finishMatchMutation,
  recheckTransactionMutation,
  saveCorrectionMutation,
  type Transaction,
  undoTransactionMutation,
} from "@/lib/api";
import { InFlightStatus } from "@/lib/bank-feed/enums";
import type { RunOnRows } from "./use-in-flight";

const forRow = (transactionId: string) => ({ path: { transactionId } });

/** Everything that can be done to a single row, apart from editing it. */
export function useRowActions({
  run,
  onSaved,
}: {
  run: RunOnRows;
  onSaved: (transaction: Transaction) => void;
}) {
  const finishMatch = useMutation(finishMatchMutation());
  const recheck = useMutation(recheckTransactionMutation());
  const undo = useMutation(undoTransactionMutation());
  const acceptQboVersion = useMutation(acceptQboVersionMutation());
  const saveCorrection = useMutation(saveCorrectionMutation());
  const discardCorrection = useMutation(discardCorrectionMutation());
  const approveCorrection = useMutation(approveCorrectionMutation());
  const attachReport = useMutation(attachPayrollReportMutation());

  /** Most actions answer with the row itself; some wrap it with how it went. */
  const runAndShow = <T extends Transaction | { transaction: Transaction }>(
    id: string,
    status: InFlightStatus | null,
    request: () => Promise<{ data: T }>,
  ) =>
    run([id], status, async () => {
      const { data } = await request();
      onSaved("transaction" in data ? data.transaction : data);
      return data;
    });

  return {
    finishMatch: (id: string) =>
      runAndShow(id, InFlightStatus.Syncing, () => finishMatch.mutateAsync(forRow(id))),
    recheck: (id: string) =>
      runAndShow(id, InFlightStatus.Syncing, () => recheck.mutateAsync(forRow(id))),
    undo: (id: string, overwriteSyncToken?: string) =>
      runAndShow(id, InFlightStatus.Undoing, () =>
        undo.mutateAsync({ ...forRow(id), body: { overwriteSyncToken } }),
      ),
    acceptQboVersion: (id: string, syncToken: string) =>
      runAndShow(id, null, () =>
        acceptQboVersion.mutateAsync({ ...forRow(id), body: { syncToken } }),
      ),
    saveCorrection: (id: string, body: CorrectionRequest) =>
      runAndShow(id, null, () => saveCorrection.mutateAsync({ ...forRow(id), body })),
    discardCorrection: (id: string) =>
      runAndShow(id, null, () => discardCorrection.mutateAsync(forRow(id))),
    approveCorrection: (id: string) =>
      runAndShow(id, null, () => approveCorrection.mutateAsync(forRow(id))),
    attachReport: (id: string) => runAndShow(id, null, () => attachReport.mutateAsync(forRow(id))),
  };
}
