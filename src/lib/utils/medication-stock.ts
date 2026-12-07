import { SplitPayload } from "@/types/medication-stock";
import { MAX_SPLITS } from "@/lib/constants/medicationStock";
import {
  availableQuantityBy,
  ORDERABLE_STOCK_STATUS,
  stockLevel,
} from "@/lib/domain/medicationStock";

type LowStockCandidate = {
  quantity: number;
  stockStatus: string;
  expiry: Date | string;
  medicationActiveIngredientId: number;
  fallBelow: number;
};

/**
 * Flags the active rows of an active ingredient as low stock when its
 * available quantity (active, unexpired; see `isAvailableStock`) is at or
 * below the configured threshold. Expired active stock counts as nothing,
 * so an ingredient whose only batch has expired is flagged: the flag matches
 * what an order can actually take.
 */
export function annotateLowStock<T extends LowStockCandidate>(
  rows: T[],
  now: Date = new Date(),
): (T & { isLowStock: boolean })[] {
  const totals = availableQuantityBy(
    rows,
    (row) => row.medicationActiveIngredientId,
    now,
  );

  return rows.map((item) => ({
    ...item,
    isLowStock:
      item.stockStatus === ORDERABLE_STOCK_STATUS &&
      stockLevel(
        totals.get(item.medicationActiveIngredientId) ?? 0,
        item.fallBelow,
      ) !== "ok",
  }));
}

function splitKey(split: SplitPayload) {
  return JSON.stringify([
    split.location,
    split.stockStatus,
    split.quantity,
    split.remarks ?? "",
  ]);
}

function areSplitsDistinct(splits: SplitPayload[]) {
  return new Set(splits.map(splitKey)).size === splits.length;
}

export function validateSplits(splits: SplitPayload[], parentQty: number) {
  if (splits.length === 0) {
    return {
      success: false,
      message: "Submitting without a split does nothing!",
    };
  }

  if (splits.length === 1) {
    return {
      success: false,
      message:
        "Please use the editing function instead to edit a single split!",
    };
  }

  if (splits.length > MAX_SPLITS) {
    return {
      success: false,
      message: `Please do not exceed ${MAX_SPLITS} splits!`,
    };
  }

  const quantity = splits.reduce(
    (accumulator, current) => accumulator + current.quantity,
    0,
  );

  if (quantity !== parentQty) {
    return {
      success: false,
      message: "Child stock quantity does not equal parent stock quantity!",
    };
  }

  if (!areSplitsDistinct(splits)) {
    return {
      success: false,
      message: "Splits are not distinct!",
    };
  }

  return {
    success: true,
    message: "Splits are valid!",
  };
}

/** A draft split row (or the whole draft): valid, or invalid with why. */
export type SplitCheck =
  | { kind: "valid" }
  | { kind: "invalid"; reason: string };

/** Checks one draft split row before it is sent. */
export function checkSplitRow(
  split: Pick<SplitPayload, "location" | "quantity">,
): SplitCheck {
  if (!split.location.trim()) {
    return { kind: "invalid", reason: "Enter a location." };
  }
  if (!Number.isInteger(split.quantity) || split.quantity < 1) {
    return { kind: "invalid", reason: "Enter a quantity of at least 1." };
  }
  return { kind: "valid" };
}

/**
 * Checks a whole split draft: every row first (naming the first bad row),
 * then the draft as a set (`validateSplits`).
 */
export function checkSplitDraft(
  splits: SplitPayload[],
  parentQty: number,
): SplitCheck {
  for (const [index, split] of splits.entries()) {
    const row = checkSplitRow(split);
    if (row.kind === "invalid") {
      return { kind: "invalid", reason: `Split ${index + 1}: ${row.reason}` };
    }
  }
  const { success, message } = validateSplits(splits, parentQty);
  return success ? { kind: "valid" } : { kind: "invalid", reason: message };
}

/**
 * Allocates `quantity` across `candidates` in the order given.
 * Stocks that are fully consumed are returned in `wholeStockIds`; the final stock,
 * if only partly consumed, is returned as `partial` with the amount to take from it.
 */
export function allocateStock<T extends { id: number; quantity: number }>(
  candidates: T[],
  quantity: number,
) {
  let outstanding = quantity;
  const wholeStockIds: number[] = [];
  let partial: { stock: T; take: number } | null = null;

  for (const stock of candidates) {
    if (outstanding === 0) {
      break;
    }

    if (stock.quantity <= outstanding) {
      wholeStockIds.push(stock.id);
      outstanding -= stock.quantity;
    } else {
      partial = { stock, take: outstanding };
      outstanding = 0;
    }
  }

  if (outstanding > 0) {
    return {
      success: false as const,
      message: `Insufficient stock: ${quantity - outstanding} of ${quantity} available.`,
    };
  }

  return {
    success: true as const,
    wholeStockIds,
    partial,
  };
}

/** Formats a stock row only; saved names and remarks remain unchanged. */
export function stockMedicineDisplay(name: string, remarks: string | null) {
  const strengthPattern =
    /(?<![\w./+-])\d+(?:\.\d+)?\s*(?:mcg|[µμ]g|mg|g)(?:\s*\/\s*(?:\d+(?:\.\d+)?\s*)?(?:ml|l|g))?\b(?!\s*\/)/gi;
  const strengths = remarks?.match(strengthPattern) ?? [];
  const existing = name.match(strengthPattern) ?? [];
  const strength = strengths[0];
  // Leave multiple or conflicting strengths intact rather than guess which applies.
  if (
    !strength ||
    strengths.length !== 1 ||
    existing.length > 1 ||
    (existing.length &&
      existing[0]?.replace(/\s/g, "").toLowerCase() !==
        strength.replace(/\s/g, "").toLowerCase())
  ) {
    return { name, remarks: remarks ?? "" };
  }
  return {
    name: existing.length ? name : `${name} (${strength})`,
    remarks: (remarks ?? "")
      .replace(strength, "")
      .replace(/\(\s*\)/g, "")
      .replace(/^[\s,;:-]+|[\s,;:-]+$/g, "")
      .trim(),
  };
}
