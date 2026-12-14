"use client";

import { useState } from "react";
import type { ButtonState } from "@/components/motion/button/stateful";
import type { Account } from "@/lib/api";
import { accountLabel, isInAccountFilter, isIncomplete } from "@/lib/bank-feed/account";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { ConfirmAction } from "../confirm/ConfirmAction";
import type { Confirmation } from "../confirm/confirmations";
import { ClearedDock } from "./ClearedDock";
import { MatchFaultCard, PullGapCard } from "./FaultCards";
import { groupRows } from "./group-rows";
import { CorrectionDraftCard, JudgmentCard } from "./JudgmentCards";
import { KanbanProvider } from "./kanban-context";
import { KanbanColumn, KanbanColumnId } from "./KanbanColumn";
import { ResumeCard } from "./ResumeCard";
import { RoutineFastLane } from "./RoutineFastLane";
import { WaitingCard } from "./WaitingCard";

interface KanbanBoardProps {
  clientName: string;
  accounts: Account[];
  selectedAccountId: string;
  transactions: FeedRow[];
  selectedTransactionId: string | null;
  batchState: ButtonState;
}

export function KanbanBoard({
  clientName,
  accounts,
  selectedAccountId,
  transactions,
  selectedTransactionId,
  batchState,
}: KanbanBoardProps) {
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const groups = groupRows(transactions);
  const incompleteAccounts = accounts.filter(
    (account) => isIncomplete(account) && isInAccountFilter(account.id, selectedAccountId),
  );
  const kanban = {
    selectedTransactionId,
    labelAccount: (accountId: string) => accountLabel(accounts, accountId),
    askToConfirm: setConfirmation,
  };

  return (
    <KanbanProvider value={kanban}>
      {/* The bottom padding keeps the last cards clear of the floating dock. */}
      <div className="flex flex-col gap-4 pb-16">
        <RoutineFastLane
          clientName={clientName}
          rows={transactions}
          routineRows={groups.routine}
          batchState={batchState}
        />

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
          <KanbanColumn
            id={KanbanColumnId.Faults}
            count={incompleteAccounts.length + groups.matchFaults.length}
          >
            {incompleteAccounts.map((account) => (
              <PullGapCard key={account.id} account={account} />
            ))}
            {groups.matchFaults.map((row) => (
              <MatchFaultCard key={row.id} transaction={row} />
            ))}
          </KanbanColumn>

          <KanbanColumn id={KanbanColumnId.Resumable} count={groups.resumable.length}>
            {groups.resumable.map((row) => (
              <ResumeCard key={row.id} transaction={row} />
            ))}
          </KanbanColumn>

          <KanbanColumn
            id={KanbanColumnId.Judgment}
            count={groups.needsJudgment.length + groups.correctionDrafts.length}
          >
            {groups.correctionDrafts.map((row) => (
              <CorrectionDraftCard key={`correction-${row.id}`} transaction={row} />
            ))}
            {groups.needsJudgment.map((row) => (
              <JudgmentCard key={row.id} transaction={row} />
            ))}
          </KanbanColumn>

          <KanbanColumn id={KanbanColumnId.Waiting} count={groups.waiting.length}>
            {groups.waiting.map((row) => (
              <WaitingCard key={row.id} transaction={row} />
            ))}
          </KanbanColumn>
        </div>

        {groups.cleared.length > 0 && <ClearedDock rows={groups.cleared} />}

        <ConfirmAction confirmation={confirmation} onClose={() => setConfirmation(null)} />
      </div>
    </KanbanProvider>
  );
}
