import { AppPanel } from "@/components/app/AppPanel";
import { dentalSection } from "@/components/dental/sections";
import type { DentalConsultationFormApi } from "@/components/dental/DentalConsultationForm";
import {
  chiefComplaintSchema,
  DENTAL_TEXT_MAX,
  nullDefaults,
} from "@/lib/validation/dental";

export const chiefComplaintDefaultValues = nullDefaults(chiefComplaintSchema);

export function ChiefComplaintSection({
  form,
}: {
  form: DentalConsultationFormApi;
}) {
  return (
    <AppPanel
      id="chief-complaint"
      title={dentalSection("chief-complaint").title}
    >
      <form.AppField name="chiefComplaint">
        {(field) => (
          <field.TextareaField
            label="Chief complaint"
            labelClassName="sr-only"
            rows={2}
            placeholder="What brings the patient to the dental station?"
            maxLength={DENTAL_TEXT_MAX}
          />
        )}
      </form.AppField>
    </AppPanel>
  );
}
