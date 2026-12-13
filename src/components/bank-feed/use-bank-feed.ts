"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  acceptQboVersionMutation,
  type ApiFailure,
  approveCorrectionMutation,
  approveTransactionsMutation,
  attachPayrollReportMutation,
  type CorrectionRequest,
  discardCorrectionMutation,
  finishMatchMutation,
  isApiFailure,
  listAccountsOptions,
  type ListTransactionsResponse,
  listSyncLogsOptions,
  listTransactionsOptions,
  listTransactionsQueryKey,
  pullAccountMutation,
  recheckTransactionMutation,
  resetDemoMutation,
  saveCorrectionMutation,
  type SplitLine,
  type Transaction,
  undoTransactionMutation,
  unwrap,
} from "@/lib/api";
import type { FeedRow } from "./types";
import { useRowEdits } from "./use-row-edits";

type Busy = "syncing_to_qbo" | "undoing_qbo";

/**
 * One client's feed and everything the accountant can do to it. Actions report their own failures
 * through `onFailure` and resolve to null, so callers only handle success.
 */
export function useBankFeed(clientId: string, onFailure: (failure: ApiFailure) => void) {
  const queryClient = useQueryClient();
  const path = { clientId };
  const accounts = useQuery({ ...listAccountsOptions({ path }), select: unwrap });
  const transactions = useQuery({ ...listTransactionsOptions({ path }), select: unwrap });
  const logs = useQuery({ ...listSyncLogsOptions({ path }), select: unwrap });

  const [busy, setBusy] = useState<Record<string, Busy>>({});
  const [ticked, setTicked] = useState<Record<string, boolean>>({});

  /** Shows a response straight away instead of waiting for the refresh that follows it. */
  const showSaved = (...saved: Transaction[]) => {
    const byId = new Map(saved.map((t) => [t.id, t]));
    for (const id of new Set(saved.map((t) => t.clientId))) {
      queryClient.setQueryData<ListTransactionsResponse>(
        listTransactionsQueryKey({ path: { clientId: id } }),
        (envelope) =>
          envelope && { ...envelope, data: envelope.data.map((t) => byId.get(t.id) ?? t) },
      );
    }
  };

  const edits = useRowEdits({ onSaved: showSaved, onFailure });

  const pull = useMutation(pullAccountMutation());
  const approval = useMutation(approveTransactionsMutation());
  const finish = useMutation(finishMatchMutation());
  const recheck = useMutation(recheckTransactionMutation());
  const undo = useMutation(undoTransactionMutation());
  const accept = useMutation(acceptQboVersionMutation());
  const draft = useMutation(saveCorrectionMutation());
  const discard = useMutation(discardCorrectionMutation());
  const correct = useMutation(approveCorrectionMutation());
  const report = useMutation(attachPayrollReportMutation());
  const reset = useMutation(resetDemoMutation());

  const rows: FeedRow[] = (transactions.data ?? []).map((tx) => {
    const draft = edits.drafts[tx.id];
    const row = {
      ...tx,
      ...draft,
      // The editor gives every line an id, though the API lets new ones omit it.
      splitLines: (draft?.splitLines as SplitLine[] | undefined) ?? tx.splitLines,
      userEdited: tx.userEdited || draft !== undefined,
      readiness: busy[tx.id] ?? tx.readiness,
    };
    return {
      ...row,
      selectedForBulk:
        !busy[tx.id] && tx.readiness === "ready" && (ticked[tx.id] ?? tx.suggestedForBulk),
    };
  });

  /** Saves pending edits, then runs the action with its rows marked as in progress. */
  async function run<T>(ids: string[], state: Busy | null, action: () => Promise<T>) {
    if (state)
      setBusy((prev) => ({ ...prev, ...Object.fromEntries(ids.map((id) => [id, state])) }));
    try {
      const saved = await Promise.all(ids.map(edits.save));
      return saved.every(Boolean) ? await action() : null;
    } catch (failure) {
      if (!isApiFailure(failure)) throw failure;
      onFailure(failure);
      return null;
    } finally {
      if (state) {
        const done = new Set(ids);
        setBusy((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => !done.has(id))));
      }
    }
  }

  const onRow = (transactionId: string) => ({ path: { transactionId } });

  return {
    accounts: accounts.data ?? [],
    rows,
    logs: logs.data ?? [],
    isPending: accounts.isPending || transactions.isPending,
    logsPending: logs.isPending,
    /** Set only when there is nothing to show; a failed refresh keeps the current rows. */
    failure:
      (accounts.isLoadingError ? accounts.error : null) ??
      (transactions.isLoadingError ? transactions.error : null),
    edit: edits.edit,
    save: edits.save,

    tick: (ids: string[], checked: boolean) =>
      setTicked((prev) => ({ ...prev, ...Object.fromEntries(ids.map((id) => [id, checked])) })),

    /** Rejects on failure, which is how the refresh button knows not to say "Synced". */
    pull: async (accountId: string) => {
      try {
        return (await pull.mutateAsync({ path: { clientId, accountId } })).data;
      } catch (failure) {
        if (isApiFailure(failure)) onFailure(failure);
        throw failure;
      }
    },

    approve: (ids: string[]) =>
      run(ids, "syncing_to_qbo", async () => {
        const { data } = await approval.mutateAsync({ path, body: { transactionIds: ids } });
        showSaved(...data.results.map((r) => r.transaction));
        // So a row that is later undone doesn't come back already ticked.
        setTicked((prev) => ({ ...prev, ...Object.fromEntries(ids.map((id) => [id, false])) }));
        return data;
      }),

    finishMatch: (id: string) =>
      run([id], "syncing_to_qbo", async () => {
        const { data } = await finish.mutateAsync(onRow(id));
        showSaved(data);
        return data;
      }),

    recheck: (id: string) =>
      run([id], "syncing_to_qbo", async () => {
        const { data } = await recheck.mutateAsync(onRow(id));
        showSaved(data);
        return data;
      }),

    undo: (id: string, overwriteSyncToken?: string) =>
      run([id], "undoing_qbo", async () => {
        const { data } = await undo.mutateAsync({ ...onRow(id), body: { overwriteSyncToken } });
        showSaved(data.transaction);
        return data;
      }),

    acceptQboVersion: (id: string, syncToken: string) =>
      run([id], null, async () => {
        const { data } = await accept.mutateAsync({ ...onRow(id), body: { syncToken } });
        showSaved(data.transaction);
        return data;
      }),

    saveCorrection: (id: string, body: CorrectionRequest) =>
      run([id], null, async () => {
        const { data } = await draft.mutateAsync({ ...onRow(id), body });
        showSaved(data);
        return data;
      }),

    discardCorrection: (id: string) =>
      run([id], null, async () => {
        const { data } = await discard.mutateAsync(onRow(id));
        showSaved(data);
        return data;
      }),

    approveCorrection: (id: string) =>
      run([id], null, async () => {
        const { data } = await correct.mutateAsync(onRow(id));
        showSaved(data);
        return data;
      }),

    attachReport: (id: string) =>
      run([id], null, async () => {
        const { data } = await report.mutateAsync(onRow(id));
        showSaved(data);
        return data;
      }),

    reset: () =>
      run([], null, async () => {
        const { data } = await reset.mutateAsync({});
        edits.discardAll();
        setTicked({});
        return data;
      }),
  };
}
