import { AppPanel } from "@/components/app/AppPanel";
import { dentalSection } from "@/components/dental/sections";
import type { DentalConsultationFormApi } from "@/components/dental/DentalConsultationForm";
import {
  DENTAL_TEXT_MAX,
  nullDefaults,
  remarksSchema,
} from "@/lib/validation/dental";

export const remarksDefaultValues = nullDefaults(remarksSchema);

export function RemarksSection({ form }: { form: DentalConsultationFormApi }) {
  return (
    <AppPanel id="remarks" title={dentalSection("remarks").title}>
      <form.AppField name="remarks">
        {(field) => (
          <field.TextareaField
            label="Remarks"
            labelClassName="sr-only"
            rows={3}
            placeholder="Additional notes..."
            maxLength={DENTAL_TEXT_MAX}
          />
        )}
      </form.AppField>
    </AppPanel>
  );
}
