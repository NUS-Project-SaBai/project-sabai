import { z } from "zod";
import { GUARDIANS_CONTACTED } from "@/lib/constants/referralGuardiansContacted";
import { REFERRAL_SERVICE_CLASSES } from "@/lib/constants/referralServiceClasses";
import { blankToNull } from "@/lib/validation/text";

// Blank text is stored as NULL. Always sending a value means an update can clear it.
const optionalText = z.string().trim().nullish().transform(blankToNull);

// Fields filled in at the referral booth. Every field is sent on save, and
// null clears it.
export const updateReferralBoothInput = z.object({
  id: z.number().int(),
  referredToId: z.uuid().nullable(),
  memberInChargeId: z.uuid().nullable(),
  guardiansContacted: z.enum(GUARDIANS_CONTACTED).nullable(),
  classOfService: z.enum(REFERRAL_SERVICE_CLASSES).nullable(),
  descriptionOfService: optionalText,
  patientSummaryFromScreening: optionalText,
  remarksAtBooth: optionalText,
});

export type UpdateReferralBoothInput = z.input<typeof updateReferralBoothInput>;

// Form variant: dropdowns start as "" and the guardians control is a boolean
// checkbox. Parsing turns "" into null; the component maps the checkbox to
// Yes/No/NotApplicable and the router re-validates the request with
// updateReferralBoothInput above.
export const boothFormSchema = z.object({
  referredToId: z
    .string()
    .trim()
    .transform((value) => value || null),
  memberInChargeId: z
    .string()
    .trim()
    .transform((value) => value || null),
  guardiansContacted: z.boolean(),
  classOfService: z
    .enum(REFERRAL_SERVICE_CLASSES)
    .nullable()
    .or(z.literal("").transform(() => null)),
  descriptionOfService: z.string().trim(),
  patientSummaryFromScreening: z.string().trim(),
  remarksAtBooth: z.string().trim(),
});

export type BoothFormInput = z.input<typeof boothFormSchema>;
export type BoothFormValues = z.output<typeof boothFormSchema>;

// Fields filled in at the referral party. Every field is sent on save.
export const updateReferralPartyInput = z.object({
  id: z.number().int(),
  memberOnRunId: z.uuid().nullable(),
  presentAtReferralParty: z.boolean(),
  referralOutcome: optionalText,
  followUp: z.boolean(),
  doctorsUpdated: z.boolean(),
});

export type UpdateReferralPartyInput = z.input<typeof updateReferralPartyInput>;
