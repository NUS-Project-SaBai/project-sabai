import { z } from "zod";
import { TEXT_MAX_LENGTH } from "@/lib/validation/text";

/**
 * Hex colour accepted by `villageCodes.colorHex` (a `varchar(7)` column).
 * Exported so the router and the form use the same pattern.
 */
export const COLOR_HEX_REGEX = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;

/**
 * Values of the village-code create/edit form. Shared by the modal and the
 * router so code, name and colour are validated the same way on both sides.
 */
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

export type VillageCodeFormInput = z.input<typeof villageCodeFormSchema>;
export type VillageCodeFormValues = z.output<typeof villageCodeFormSchema>;
