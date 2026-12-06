import { Plus, Trash2 } from "lucide-react";
import { AppPanel } from "@/components/app/AppPanel";
import { Button } from "@/components/ui/button";
import type { DentalConsultationFormApi } from "@/components/dental/DentalConsultationForm";
import { dentalSection } from "@/components/dental/sections";

/** One line per diagnosis; blank lines are dropped on save. */
export function DentalDiagnosisSection({
  form,
}: {
  form: DentalConsultationFormApi;
}) {
  return (
    <AppPanel
      id="dental-diagnosis"
      title={dentalSection("dental-diagnosis").title}
    >
      <form.Field name="diagnoses" mode="array">
        {(field) => (
          <div className="flex flex-col gap-2">
            {field.state.value.map((_, index) => (
              <div key={index} className="flex items-start gap-2">
                <form.AppField name={`diagnoses[${index}].description`}>
                  {(subField) => (
                    <subField.TextField
                      label={`Diagnosis ${index + 1}`}
                      labelClassName="sr-only"
                      placeholder="e.g. Dental caries on 36"
                      className="flex-1"
                    />
                  )}
                </form.AppField>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => field.removeValue(index)}
                  aria-label={`Remove diagnosis ${index + 1}`}
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 aria-hidden="true" />
                  <span className="max-sm:hidden">Remove</span>
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              className="self-start max-sm:w-full"
              onClick={() => field.pushValue({ description: "" })}
            >
              <Plus aria-hidden="true" />
              Add Diagnosis
            </Button>
          </div>
        )}
      </form.Field>
    </AppPanel>
  );
}
