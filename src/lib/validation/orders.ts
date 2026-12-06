import { z } from "zod";

export const POSITIVE_QUANTITY_MESSAGE = "Please input only positive values.";

/** A whole quantity of at least one. */
export const positiveQuantity = z
  .number()
  .int()
  .min(1, POSITIVE_QUANTITY_MESSAGE);
