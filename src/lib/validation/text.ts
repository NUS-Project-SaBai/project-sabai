/** Longest value a `varchar(255)` column accepts. */
export const TEXT_MAX_LENGTH = 255;

/** Trims text and turns a blank value into `null`, which clears the column. */
export const blankToNull = (
  value: string | null | undefined,
): string | null => {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
};

/**
 * Trims text and turns a blank value into `undefined`, so a partial update
 * leaves the column untouched.
 */
export const blankToOmitted = (
  value: string | null | undefined,
): string | undefined => blankToNull(value) ?? undefined;
