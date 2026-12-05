import { z } from "zod";
import {
  partnerFormSchema,
  remarksSchema,
  type AddFormFields,
  type EditFormFields,
} from "@/lib/validation/referralPartners";

/**
 * Request input for `referralPartnersRouter`. The form schema lives in
 * `@/lib/validation/referralPartners`; the router adds the server-only
 * differences below.
 */
export const createPartnerInput = partnerFormSchema.extend({
  // Blank remarks are stored as NULL. Always sending a value means an update can clear it.
  remarks: remarksSchema.nullish().transform((value) => value || null),
});

export const updatePartnerInput = createPartnerInput.extend({
  id: z.uuid(),
});

export type { AddFormFields, EditFormFields };
