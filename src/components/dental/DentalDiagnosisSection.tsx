import { HiOutlineTrash } from "react-icons/hi";
import FormSection from "@/components/interactive/inputs/FormSection";
import type { DentalConsultationFormApi } from "@/components/dental/DentalConsultationForm";
import { Button } from "@/components/interactive/Button/Button";

/** Dental diagnosis list for the dental consultation. */
export function DentalDiagnosisSection({
  form,
}: {
  form: DentalConsultationFormApi;
}) {
  return (
    <FormSection title="Dental Diagnosis">
      <form.Field name="diagnoses" mode="array">
        {(field) => (
          <div className="space-y-4">
            {field.state.value.map((_, index) => (
              <div key={index} className="relative">
                <form.AppField name={`diagnoses[${index}].description`}>
                  {(subField) => (
                    <subField.TextareaField
                      label={`Diagnosis ${index + 1}`}
                      rows={2}
                      placeholder="e.g. Dental caries on 36"
                    />
                  )}
                </form.AppField>
                <button
                  type="button"
                  onClick={() => field.removeValue(index)}
                  aria-label={`Remove diagnosis ${index + 1}`}
                  className="absolute right-0 top-0 inline-flex items-center gap-1 rounded p-1 text-sm text-red-600 transition hover:bg-red-50"
                >
                  <HiOutlineTrash className="h-4 w-4" />
                  Remove
                </button>
              </div>
            ))}
            <Button
              title="Add Diagnosis +"
              colour="indigo"
              variant="outline"
              size="small"
              onClick={() => field.pushValue({ description: "" })}
            />
          </div>
        )}
      </form.Field>
    </FormSection>
  );
}
