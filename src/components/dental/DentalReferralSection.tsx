import { AppPanel } from "@/components/app/AppPanel";
import { dentalSection } from "@/components/dental/sections";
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
    <AppPanel id="referral" title={dentalSection("referral").title}>
      <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
        <form.AppField name="referredFor">
          {(field) => (
            <TypedRadioField
              field={field}
              label="Referred for"
              options={reasonOptions}
              clearable
            />
          )}
        </form.AppField>
        <form.AppField name="referralPriority">
          {(field) => (
            <TypedRadioField
              field={field}
              label="Priority"
              options={priorityOptions}
              clearable
            />
          )}
        </form.AppField>
      </div>
      <form.AppField name="referralNotes">
        {(field) => (
          <field.TextareaField
            label="Referral notes"
            rows={4}
            placeholder="e.g. Deep caries, needs restorative treatment"
            maxLength={DENTAL_TEXT_MAX}
            className="mt-3"
          />
        )}
      </form.AppField>
      <form.AppField name="recommendedFacility">
        {(field) => (
          <field.TextField
            label="Recommended facility"
            placeholder="e.g. Provincial Dental Clinic"
            maxLength={DENTAL_TEXT_MAX}
            className="mt-3"
          />
        )}
      </form.AppField>
    </AppPanel>
  );
}
