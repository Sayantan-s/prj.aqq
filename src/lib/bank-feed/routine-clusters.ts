import type { Category } from "./enums";
import type { FeedRow } from "./feed-row";
import { isRoutine } from "./row-rules";

export interface RoutineCluster {
  key: string;
  merchant: string;
  category: Category;
  rows: FeedRow[];
  selectedIds: string[];
  totalAmount: number;
  minAmount: number;
  maxAmount: number;
  lowestConfidence: number;
  editedCount: number;
  outlierIds: ReadonlySet<string>;
}

/** Strips generated filler suffixes such as " (#12)" so recurring merchant rules cluster together. */
export function normalizeRoutineMerchant(
  transaction: Pick<FeedRow, "cleanMerchant" | "vendorName">,
): string {
  const base = transaction.cleanMerchant.replace(/\s*\(#\d+\)$/, "").trim();
  return base || transaction.vendorName.trim() || transaction.cleanMerchant;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/**
 * Groups ready routine categorizations by normalized merchant so high-volume accounts read as a
 * handful of recurring vendor rules instead of dozens of flat rows, and editing one row's category
 * keeps it in the cluster so the edit can be applied to the rest.
 */
export function buildRoutineClusters(transactions: FeedRow[]): RoutineCluster[] {
  const groups = new Map<string, { merchant: string; rows: FeedRow[] }>();

  for (const transaction of transactions) {
    if (!isRoutine(transaction)) continue;
    const merchant = normalizeRoutineMerchant(transaction);
    const key = merchant.toLowerCase();
    const existing = groups.get(key);
    if (existing) {
      existing.rows.push(transaction);
    } else {
      groups.set(key, { merchant, rows: [transaction] });
    }
  }

  const clusters: RoutineCluster[] = [];

  for (const [key, { merchant, rows }] of groups) {
    const sortedRows = [...rows].toSorted(
      (a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id),
    );
    const categoryCounts = new Map<Category, number>();
    for (const row of sortedRows) {
      categoryCounts.set(row.proposedCategory, (categoryCounts.get(row.proposedCategory) ?? 0) + 1);
    }
    const category =
      [...categoryCounts.entries()].toSorted((a, b) => b[1] - a[1])[0]?.[0] ??
      sortedRows[0].proposedCategory;
    const amounts = sortedRows.map((r) => Math.abs(r.amount));
    const typical = median(amounts);
    const outlierThreshold = Math.max(25, typical * 0.35);

    const outlierIds = new Set<string>();
    if (sortedRows.length >= 3) {
      for (const row of sortedRows) {
        if (Math.abs(Math.abs(row.amount) - typical) > outlierThreshold) {
          outlierIds.add(row.id);
        }
      }
    }

    const totalAmount = amounts.reduce((sum, a) => sum + a, 0);
    const minAmount = Math.min(...amounts);
    const maxAmount = Math.max(...amounts);
    const lowestConfidence = Math.min(...sortedRows.map((r) => r.aiConfidence));
    const editedCount = sortedRows.filter((r) => r.userEdited).length;
    const selectedIds = sortedRows.filter((r) => r.selectedForBulk).map((r) => r.id);

    clusters.push({
      key,
      merchant,
      category,
      rows: sortedRows,
      selectedIds,
      totalAmount,
      minAmount,
      maxAmount,
      lowestConfidence,
      editedCount,
      outlierIds,
    });
  }

  return clusters.toSorted(
    (a, b) => b.rows.length - a.rows.length || b.totalAmount - a.totalAmount,
  );
}

/** A row's place among the other charges from its merchant. */
export interface ClusterPosition {
  cluster: RoutineCluster;
  index: number;
}

/** Null unless the row is one of several: a cluster of one has nothing to step through. */
export function findClusterPosition(
  clusters: RoutineCluster[],
  transactionId: string | null,
): ClusterPosition | null {
  for (const cluster of clusters) {
    const index = cluster.rows.findIndex((row) => row.id === transactionId);
    if (index >= 0) return cluster.rows.length > 1 ? { cluster, index } : null;
  }
  return null;
}
