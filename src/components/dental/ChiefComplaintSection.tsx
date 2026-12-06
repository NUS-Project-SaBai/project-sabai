import FormSection from "@/components/interactive/inputs/FormSection";
import { RHFTextArea } from "@/components/interactive/RHF/RHFTextArea";
import { nullableTextOptions } from "@/components/interactive/RHF/useRHFRegister";
import {
  chiefComplaintSchema,
  DENTAL_TEXT_MAX,
  nullDefaults,
} from "@/lib/validation/dental";

export const chiefComplaintDefaultValues = nullDefaults(chiefComplaintSchema);

/**
 * **Important:** Must be rendered inside a `FormProvider` whose values include
 * `ChiefComplaint`.
 */
export function ChiefComplaintSection() {
  return (
    <FormSection
      title="Chief Complaint"
      description="The patient's main reason for visiting the dental station."
    >
      <RHFTextArea
        name="chiefComplaint"
        label="Chief complaint"
        placeholder="What brings the patient to the dental station?"
        maxLength={DENTAL_TEXT_MAX}
        registerOptions={nullableTextOptions}
      />
    </FormSection>
  );
}
