/**
 * Text validation primitives shared by the client forms and the server request
 * schemas. Dependency-free apart from Zod's types, so it is safe to bundle.
 */

/**
 * Longest value a `varchar(255)` column accepts. Mirrors the 255-character
 * columns across patients, referral partners, medication brands/ingredients and
 * dental, so a bound cannot drift from the storage constraint.
 */
export const TEXT_MAX_LENGTH = 255;

/**
 * Normalises a nullable text column. Trims the value, then stores a blank one
 * as `null`.
 *
 * Contract: every field is always sent on save, and `null` clears the column.
 * A missing value (`undefined`) is treated the same as `null`.
 */
export const blankToNull = (
  value: string | null | undefined,
): string | null => {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
};

/**
 * Normalises a text column for a partial update. Trims the value, then turns a
 * blank one into `undefined`.
 *
 * Contract: omitted fields leave the column untouched. A blank value is
 * therefore omitted rather than clearing the column.
 */
export const blankToOmitted = (
  value: string | null | undefined,
): string | undefined => {
  if (value === null || value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
};
