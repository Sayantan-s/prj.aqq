"use client";

import { Drawer } from "@/components/motion/drawer";
import { CloseButton } from "@/components/shared/CloseButton";
import type { Account } from "@/lib/api";
import { InFlightStatus } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import type { ClusterPosition } from "@/lib/bank-feed/routine-clusters";
import { isCleared, isPosted } from "@/lib/bank-feed/row-rules";
import { UndoPanel } from "../undo/UndoPanel";
import { AiReasoning } from "./AiReasoning";
import { ApprovalFooter } from "./ApprovalFooter";
import { ClientReplyCallout } from "./ClientReplyCallout";
import { ClusterStepper } from "./ClusterStepper";
import { InspectorHeader } from "./InspectorHeader";
import { InspectorSkeleton } from "./InspectorSkeleton";
import { MatchRecovery } from "./MatchRecovery";
import { ProposalEditor } from "./ProposalEditor";

interface InspectorContentProps {
  transaction: FeedRow;
  account?: Account;
  clientContactName: string;
  /** Set when the row is one of several routine charges from the same merchant. */
  clusterPosition: ClusterPosition | null;
  onClose: () => void;
}

interface InspectorDrawerProps extends Omit<InspectorContentProps, "transaction"> {
  /** Null while the row's client is still loading. */
  transaction: FeedRow | null;
  open: boolean;
}

export function InspectorDrawer({ transaction, open, ...content }: InspectorDrawerProps) {
  const { onClose } = content;
  return (
    <Drawer
      open={open}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      side="right"
      ariaLabel={transaction ? `Inspect ${transaction.cleanMerchant}` : "Transaction inspector"}
      className="w-full max-w-[560px] overflow-hidden p-0"
    >
      {transaction ? (
        <InspectorContent key={transaction.id} transaction={transaction} {...content} />
      ) : (
        <>
          <InspectorSkeleton />
          <CloseButton
            label="Close inspector"
            onClose={onClose}
            className="absolute top-[26px] right-6"
          />
        </>
      )}
    </Drawer>
  );
}

function InspectorContent({
  transaction,
  account,
  clientContactName,
  clusterPosition,
  onClose,
}: InspectorContentProps) {
  const editable = !isPosted(transaction);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <InspectorHeader transaction={transaction} account={account} onClose={onClose} />

      <div
        className="flex-1 space-y-4 overflow-y-auto px-6 py-5"
        data-drawer-no-drag
        // What is being posted must not change underneath it.
        inert={transaction.readiness === InFlightStatus.Syncing}
      >
        {clusterPosition && (
          <ClusterStepper transactionId={transaction.id} position={clusterPosition} />
        )}
        <AiReasoning transaction={transaction} />
        <ClientReplyCallout transaction={transaction} />
        <MatchRecovery transaction={transaction} />
        {isCleared(transaction) && <UndoPanel transaction={transaction} />}
        {editable && (
          <ProposalEditor
            transaction={transaction}
            cluster={clusterPosition?.cluster}
            contactName={clientContactName}
          />
        )}
      </div>

      {editable && <ApprovalFooter transaction={transaction} cluster={clusterPosition?.cluster} />}
    </div>
  );
}
