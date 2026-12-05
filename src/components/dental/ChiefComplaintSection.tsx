import FormSection from "@/components/interactive/inputs/FormSection";
import type { DentalConsultationFormApi } from "@/components/dental/DentalConsultationForm";
import {
  chiefComplaintSchema,
  DENTAL_TEXT_MAX,
  nullDefaults,
} from "@/lib/validation/dental";

export const chiefComplaintDefaultValues = nullDefaults(chiefComplaintSchema);

/** Chief complaint section for the dental consultation. */
export function ChiefComplaintSection({
  form,
}: {
  form: DentalConsultationFormApi;
}) {
  return (
    <FormSection
      title="Chief Complaint"
      description="The patient's main reason for visiting the dental station."
    >
      <form.AppField name="chiefComplaint">
        {(field) => (
          <field.TextareaField
            label="Chief complaint"
            placeholder="What brings the patient to the dental station?"
            maxLength={DENTAL_TEXT_MAX}
          />
        )}
      </form.AppField>
    </FormSection>
  );
}
