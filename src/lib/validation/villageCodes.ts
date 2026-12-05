import { z } from "zod";
import { TEXT_MAX_LENGTH } from "@/lib/validation/text";

/** Hex colour stored in `villageCodes.colorHex` (a `varchar(7)` column). */
export const COLOR_HEX_REGEX = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;

/** Village-code create/edit form, also used by the router. */
export const villageCodeFormSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Missing Code!")
    .max(TEXT_MAX_LENGTH, "Code must be 255 characters or fewer."),
  name: z
    .string()
    .trim()
    .min(1, "Missing Name!")
    .max(TEXT_MAX_LENGTH, "Name must be 255 characters or fewer."),
  colorHex: z.string().regex(COLOR_HEX_REGEX, "Invalid Hex"),
  isVisible: z.boolean(),
});
