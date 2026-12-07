import FormSection from "@/components/interactive/inputs/FormSection";
import type { DentalConsultationFormApi } from "@/components/dental/DentalConsultationForm";
import {
  DENTAL_TEXT_MAX,
  nullDefaults,
  remarksSchema,
} from "@/lib/validation/dental";

export const remarksDefaultValues = nullDefaults(remarksSchema);

/** Remarks section for the dental consultation. */
export function RemarksSection({ form }: { form: DentalConsultationFormApi }) {
  return (
    <FormSection title="Remarks">
      <form.AppField name="remarks">
        {(field) => (
          <field.TextareaField
            label="Remarks"
            rows={4}
            placeholder="Additional notes..."
            maxLength={DENTAL_TEXT_MAX}
          />
        )}
      </form.AppField>
    </FormSection>
  );
}
