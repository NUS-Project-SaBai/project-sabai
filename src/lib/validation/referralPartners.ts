import { z } from "zod";

export const REMARKS_MAX_LENGTH = 255;

export const remarksSchema = z
  .string()
  .trim()
  .max(
    REMARKS_MAX_LENGTH,
    `Remarks must be ${REMARKS_MAX_LENGTH} characters or fewer.`,
  );

/**
 * Values of the referral-partner create/edit form. Shared by the add modal and
 * the inline row.
 */
export const partnerFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Please input a name.")
    .max(255, "Name must be 255 characters or fewer."),
  remarks: remarksSchema,
  isActive: z.boolean(),
});

export const editPartnerFormSchema = partnerFormSchema.extend({
  id: z.uuid(),
});

export type AddFormFields = z.infer<typeof partnerFormSchema>;
export type EditFormFields = z.infer<typeof editPartnerFormSchema>;

export const PARTNER_DEFAULT_VALUES: AddFormFields = {
  name: "",
  remarks: "",
  isActive: true,
};

/** Defaults for editing an existing row; `null` remarks are edited as "". */
export const toPartnerFormValues = (partner: {
  id: string;
  name: string;
  remarks: string | null;
  isActive: boolean;
}): EditFormFields => ({
  id: partner.id,
  name: partner.name,
  remarks: partner.remarks ?? "",
  isActive: partner.isActive,
});

/** Payload for `referralPartnersRouter.create`. */
export const toPartnerPayload = (values: AddFormFields) => ({
  name: values.name,
  remarks: values.remarks,
  isActive: values.isActive,
});

/** Payload for `referralPartnersRouter.update`. */
export const toPartnerUpdatePayload = (
  values: EditFormFields,
): AddFormFields & { id: string } => ({
  id: values.id,
  name: values.name,
  remarks: values.remarks,
  isActive: values.isActive,
});
