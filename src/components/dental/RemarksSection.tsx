import FormSection from "@/components/interactive/inputs/FormSection";
import { RHFTextArea } from "@/components/interactive/RHF/RHFTextArea";
import { nullableTextOptions } from "@/components/interactive/RHF/useRHFRegister";
import {
  DENTAL_TEXT_MAX,
  nullDefaults,
  remarksSchema,
} from "@/lib/validation/dental";

export const remarksDefaultValues = nullDefaults(remarksSchema);

/**
 * **Important:** Must be rendered inside a `FormProvider` whose values include
 * `Remarks`.
 */
export function RemarksSection() {
  return (
    <FormSection title="Remarks">
      <RHFTextArea
        name="remarks"
        label="Remarks"
        rows={4}
        placeholder="Additional notes..."
        maxLength={DENTAL_TEXT_MAX}
        registerOptions={nullableTextOptions}
      />
    </FormSection>
  );
}
