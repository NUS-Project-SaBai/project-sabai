import FormSection from "@/components/interactive/inputs/FormSection";
import { RHFInput } from "@/components/interactive/RHF/RHFInput";
import { RHFRadio, toOptions } from "@/components/interactive/RHF/RHFRadio";
import { nullableTextOptions } from "@/components/interactive/RHF/useRHFRegister";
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

const reasonOptions = toOptions(dentalReferralReasonValues);
const priorityOptions = toOptions(dentalReferralPriorityValues);

export function DentalReferralSection() {
  return (
    <FormSection title="Referral">
      <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
        <RHFRadio
          name="referredFor"
          label="Referred for"
          radioOptions={reasonOptions}
          inline
        />
        <RHFRadio
          name="referralPriority"
          label="Priority"
          radioOptions={priorityOptions}
          inline
        />
        <RHFInput
          name="referralNotes"
          label="Referral notes"
          type="text"
          placeholder="e.g. Deep caries, needs restorative treatment"
          maxLength={DENTAL_TEXT_MAX}
          registerOptions={nullableTextOptions}
        />
        <RHFInput
          name="recommendedFacility"
          label="Recommended facility"
          type="text"
          placeholder="e.g. Provincial Dental Clinic"
          maxLength={DENTAL_TEXT_MAX}
          registerOptions={nullableTextOptions}
        />
      </div>
    </FormSection>
  );
}
