"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  type ApiFailure,
  approveTransactionsMutation,
  isApiFailure,
  listAccountsOptions,
  listSyncLogsOptions,
  listTransactionsOptions,
  pullAccountMutation,
  resetDemoMutation,
  unwrap,
} from "@/lib/api";
import { InFlightStatus } from "@/lib/bank-feed/enums";
import { toFeedRow } from "./to-feed-row";
import { useInFlight } from "./use-in-flight";
import { useNewRows } from "./use-new-rows";
import { useRowActions } from "./use-row-actions";
import { useRowEdits } from "./use-row-edits";
import { useShowSaved } from "./use-show-saved";

export type BankFeed = ReturnType<typeof useBankFeed>;

/**
 * One client's feed and everything the accountant can do to it. Actions report their own failures
 * through `onFailure` and resolve to null, so callers only handle success.
 */
export function useBankFeed(clientId: string, onFailure: (failure: ApiFailure) => void) {
  const path = { clientId };
  const accounts = useQuery({ ...listAccountsOptions({ path }), select: unwrap });
  const transactions = useQuery({ ...listTransactionsOptions({ path }), select: unwrap });
  const logs = useQuery({ ...listSyncLogsOptions({ path }), select: unwrap });

  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const tick = (ids: string[], checked: boolean) =>
    setTicked((prev) => ({ ...prev, ...Object.fromEntries(ids.map((id) => [id, checked])) }));

  const newRows = useNewRows();
  const showSaved = useShowSaved();
  const edits = useRowEdits({ onSaved: showSaved, onFailure });
  const inFlight = useInFlight({ saveEdits: edits.save, onFailure });
  const rowActions = useRowActions({ run: inFlight.run, onSaved: showSaved });

  const pull = useMutation(pullAccountMutation());
  const approval = useMutation(approveTransactionsMutation());
  const reset = useMutation(resetDemoMutation());

  return {
    accounts: accounts.data ?? [],
    rows: (transactions.data ?? []).map((transaction) =>
      toFeedRow(transaction, {
        draft: edits.drafts[transaction.id],
        inFlight: inFlight.statuses[transaction.id],
        ticked: ticked[transaction.id],
      }),
    ),
    logs: logs.data ?? [],
    isPending: accounts.isPending || transactions.isPending,
    logsPending: logs.isPending,
    /** Set only when there is nothing to show; a failed refresh keeps the current rows. */
    failure:
      (accounts.isLoadingError ? accounts.error : null) ??
      (transactions.isLoadingError ? transactions.error : null),

    newRowIds: newRows.newRowIds,
    justArrivedRowIds: newRows.justArrivedRowIds,
    highlightNew: newRows.highlight,

    edit: edits.edit,
    save: edits.save,
    tick,
    ...rowActions,

    /** Rejects on failure, which is how the refresh button knows not to say "Synced". */
    pull: async (accountId: string) => {
      try {
        const { data } = await pull.mutateAsync({ path: { clientId, accountId } });
        if (data.recoveredTransactions.length > 0) {
          newRows.highlight(data.recoveredTransactions.map((t) => t.id));
        }
        return data;
      } catch (failure) {
        if (isApiFailure(failure)) onFailure(failure);
        throw failure;
      }
    },

    approve: (ids: string[]) =>
      inFlight.run(ids, InFlightStatus.Syncing, async () => {
        const { data } = await approval.mutateAsync({ path, body: { transactionIds: ids } });
        showSaved(...data.results.map((result) => result.transaction));
        // So a row that is later undone doesn't come back already ticked.
        tick(ids, false);
        newRows.drop(ids);
        return data;
      }),

    reset: () =>
      inFlight.run([], null, async () => {
        const { data } = await reset.mutateAsync({});
        edits.discardAll();
        setTicked({});
        newRows.clear();
        return data;
      }),
  };
}
