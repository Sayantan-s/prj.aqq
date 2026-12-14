import type { FeedRow } from "@/lib/bank-feed/feed-row";
import { Readiness } from "@/lib/bank-feed/enums";
import { isPostedOrPosting, needsReview } from "@/lib/bank-feed/row-rules";

export const TableTab = {
  All: "all",
  Review: "review",
  Ready: "ready",
  Synced: "synced",
} as const;
export type TableTab = (typeof TableTab)[keyof typeof TableTab];

export const TABLE_TABS: {
  id: TableTab;
  label: string;
  includes: (row: FeedRow) => boolean;
}[] = [
  { id: TableTab.All, label: "All", includes: () => true },
  { id: TableTab.Review, label: "Needs Review", includes: needsReview },
  {
    id: TableTab.Ready,
    label: "Ready",
    includes: (row) => row.readiness === Readiness.Ready,
  },
  { id: TableTab.Synced, label: "Synced / Faults", includes: isPostedOrPosting },
];

const matchesSearch = (row: FeedRow, search: string) =>
  [row.cleanMerchant, row.bankDescription, row.proposedCategory].some((text) =>
    text.toLowerCase().includes(search),
  );

export function filterRows(rows: FeedRow[], tab: TableTab, query: string) {
  const includes = TABLE_TABS.find(({ id }) => id === tab)?.includes ?? (() => true);
  const search = query.trim() && query.toLowerCase();
  return rows.filter((row) => includes(row) && (!search || matchesSearch(row, search)));
}
