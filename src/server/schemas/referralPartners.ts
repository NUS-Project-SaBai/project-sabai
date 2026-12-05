import { z } from "zod";
import {
  partnerFormSchema,
  remarksSchema,
} from "@/lib/validation/referralPartners";
import { blankToNull } from "@/lib/validation/text";

export const createPartnerInput = partnerFormSchema.extend({
  // Blank remarks are stored as NULL. Always sending a value means an update can clear it.
  remarks: remarksSchema.nullish().transform(blankToNull),
});

export const updatePartnerInput = createPartnerInput.extend({
  id: z.uuid(),
});
