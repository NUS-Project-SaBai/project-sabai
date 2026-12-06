import { z } from "zod";

/**
 * Message shown whenever a whole quantity must be at least one. Shared by the
 * order, consult and medication-stock forms and their request schemas so the
 * rule and its wording stay in one place.
 */
export const POSITIVE_QUANTITY_MESSAGE = "Please input only positive values.";

/**
 * A quantity of whole units that must be at least one. Zero, negative and
 * fractional quantities are rejected.
 */
export const positiveQuantity = z
  .number()
  .int()
  .min(1, POSITIVE_QUANTITY_MESSAGE);
