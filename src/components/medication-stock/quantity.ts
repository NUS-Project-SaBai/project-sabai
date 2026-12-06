/**
 * A quantity with its unit ("200 tablets", "5 mL"), so a bare number is never
 * ambiguous. Without a unit the number stands alone.
 */
export function formatQuantity(
  quantity: number | string | null | undefined,
  unit?: string | null,
) {
  if (quantity === null || quantity === undefined || quantity === "") {
    return "–";
  }
  return unit ? `${quantity} ${unit}` : String(quantity);
}
