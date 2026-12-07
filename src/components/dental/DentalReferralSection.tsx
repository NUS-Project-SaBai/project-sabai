import FormSection from "@/components/interactive/inputs/FormSection";
import {
  TypedRadioField,
  toRadioOptions,
} from "@/components/form/typed-radio-field";
import type { DentalConsultationFormApi } from "@/components/dental/DentalConsultationForm";
import {
  dentalReferralReasonValues,
  dentalReferralPriorityValues,
} from "@/lib/constants/dental";
import {
  dentalReferralSchema,
  DENTAL_TEXT_MAX,
  nullDefaults,
} from "@/lib/validation/dental";

export const dentalReferralDefaultValues = nullDefaults(dentalReferralSchema);

const reasonOptions = toRadioOptions(dentalReferralReasonValues);
const priorityOptions = toRadioOptions(dentalReferralPriorityValues);

export function DentalReferralSection({
  form,
}: {
  form: DentalConsultationFormApi;
}) {
  return (
    <FormSection title="Referral">
      <div className="space-y-4">
        <form.AppField name="referredFor">
          {(field) => (
            <TypedRadioField
              field={field}
              label="Referred for"
              options={reasonOptions}
            />
          )}
        </form.AppField>
        <form.AppField name="referralPriority">
          {(field) => (
            <TypedRadioField
              field={field}
              label="Priority"
              options={priorityOptions}
            />
          )}
        </form.AppField>
        <form.AppField name="referralNotes">
          {(field) => (
            <field.TextareaField
              label="Referral notes"
              rows={4}
              placeholder="e.g. Deep caries, needs restorative treatment"
              maxLength={DENTAL_TEXT_MAX}
            />
          )}
        </form.AppField>
        <form.AppField name="recommendedFacility">
          {(field) => (
            <field.TextField
              label="Recommended facility"
              placeholder="e.g. Provincial Dental Clinic"
              maxLength={DENTAL_TEXT_MAX}
            />
          )}
        </form.AppField>
      </div>
    </FormSection>
  );
}
