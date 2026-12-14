"use client";

import { createContext, type ReactNode, use } from "react";
import type { Confirmation } from "../confirm/confirmations";

interface Kanban {
  selectedTransactionId: string | null;
  labelAccount: (accountId: string) => string;
  /** Nothing on the board is saved without asking first. */
  askToConfirm: (confirmation: Confirmation) => void;
}

const KanbanContext = createContext<Kanban | null>(null);

export function KanbanProvider({ value, children }: { value: Kanban; children: ReactNode }) {
  return <KanbanContext value={value}>{children}</KanbanContext>;
}

export function useKanban(): Kanban {
  const kanban = use(KanbanContext);
  if (!kanban) throw new Error("useKanban needs a KanbanProvider above it.");
  return kanban;
}
