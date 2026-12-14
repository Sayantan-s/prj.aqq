"use client";

import { FilePenLine } from "lucide-react";
import { useState } from "react";
import { StatefulButton } from "@/components/motion/button/stateful";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { InFlightStatus, QboEntryField } from "@/lib/bank-feed/enums";
import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { useBankFeedActions } from "../bank-feed-actions";
import { HoldToUndo } from "./HoldToUndo";
import { PanelTitle } from "./PanelTitle";
import type { EditedBlock } from "./undo-status";

const FIELD_LABELS: Record<QboEntryField, string> = {
  [QboEntryField.Vendor]: "Vendor",
  [QboEntryField.Category]: "Category",
  [QboEntryField.Memo]: "Memo",
  [QboEntryField.SplitLines]: "Split lines",
};

/** Someone changed the entry in QuickBooks: keep their version, or undo it knowingly. */
export function EditedInQbo({ transaction, block }: { transaction: FeedRow; block: EditedBlock }) {
  const { undo, acceptQboVersion } = useBankFeedActions();
  const [accepting, setAccepting] = useState(false);
  const accept = async () => {
    setAccepting(true);
    await acceptQboVersion(transaction.id, block.syncToken);
    setAccepting(false);
  };

  return (
    <div className="space-y-3 rounded-xl border border-amber-400 bg-amber-50/70 p-4 dark:bg-amber-950/20">
      <div>
        <PanelTitle icon={<FilePenLine className="size-4 shrink-0 text-amber-700" />}>
          Edited in QuickBooks since Aqqrue posted it
        </PanelTitle>
        <p className="mt-1 text-[11px] leading-relaxed text-amber-900 dark:text-amber-300">
          {block.editedBy}, <RelativeTime value={block.editedAt} />. Nothing has been undone.
        </p>
      </div>

      <QboChanges changes={block.changes} />

      <div className="flex flex-wrap items-center justify-between gap-2" inert={accepting}>
        <StatefulButton
          size="sm"
          state={accepting ? "loading" : "idle"}
          loadingText="Updating"
          disabled={transaction.readiness === InFlightStatus.Undoing}
          onClick={() => void accept()}
          className="h-9 w-[190px] rounded-lg"
        >
          Keep QuickBooks Version
        </StatefulButton>
        <HoldToUndo
          transaction={transaction}
          label="Hold to Undo Anyway"
          onHold={() => void undo(transaction.id, block.syncToken)}
        />
      </div>
      <p className="text-[11px] leading-relaxed text-amber-900 dark:text-amber-300">
        Keeping their version updates Aqqrue and leaves the row cleared. Undoing anyway voids{" "}
        {transaction.qboEntryId}, including the changes above.
      </p>
    </div>
  );
}

function QboChanges({ changes }: Pick<EditedBlock, "changes">) {
  return (
    <dl className="divide-y divide-border rounded-lg border border-border bg-background text-[11px]">
      {changes.map((change) => (
        <div key={change.field} className="grid gap-x-3 gap-y-1.5 p-3 sm:grid-cols-2">
          <dt className="font-semibold text-foreground sm:col-span-2">
            {FIELD_LABELS[change.field]}
          </dt>
          <dd className="text-muted-foreground">
            <span className="block text-[10px]">Aqqrue posted</span>
            <span className="break-words">{change.posted || "(empty)"}</span>
          </dd>
          <dd className="text-foreground">
            <span className="block text-[10px] text-muted-foreground">QuickBooks has now</span>
            <span className="font-medium break-words">{change.current || "(empty)"}</span>
          </dd>
        </div>
      ))}
      {changes.length === 0 && (
        <p className="p-3 text-muted-foreground">
          The edit was to a field Aqqrue doesn&apos;t track. Check the entry in QuickBooks.
        </p>
      )}
    </dl>
  );
}
