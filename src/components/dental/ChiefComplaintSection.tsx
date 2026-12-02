import FormSection from "@/components/interactive/inputs/FormSection";
import {
  nullableTextOptions,
  RHFInput,
} from "@/components/interactive/RHF/RHFInput";
import { chiefComplaintSchema, nullDefaults } from "@/lib/validation/dental";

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
      <RHFInput
        name="chiefComplaint"
        label="Chief complaint"
        type="text"
        placeholder="What brings the patient to the dental station?"
        maxLength={255}
        registerOptions={nullableTextOptions}
      />
    </FormSection>
  );
}
