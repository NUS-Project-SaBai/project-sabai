import FormSection from "@/components/interactive/inputs/FormSection";
import {
  TypedRadioField,
  toRadioOptions,
} from "@/components/form/typed-radio-field";
import type { DentalConsultationFormApi } from "@/components/dental/DentalConsultationForm";
import { doneNotDoneValues } from "@/lib/constants/dental";
import {
  type DentalTreatment,
  DENTAL_TEXT_MAX,
  dentalTreatmentSchema,
  nullDefaults,
} from "@/lib/validation/dental";

export const treatmentProvidedDefaultValues = nullDefaults(
  dentalTreatmentSchema,
);

type PrefixOf<
  Suffix extends string,
  Key = keyof DentalTreatment,
> = Key extends `${infer Prefix}${Suffix}` ? Prefix : never;

/** Prefixes that have a `Status`, `Operator` and `ToothNumber` column. */
type TreatmentPrefix = PrefixOf<"Status"> &
  PrefixOf<"Operator"> &
  PrefixOf<"ToothNumber">;

const treatments = [
  { prefix: "fluoride", label: "Fluoride" },
  { prefix: "sealant", label: "Sealant" },
  { prefix: "sdf", label: "SDF" },
  { prefix: "scaling", label: "Scaling" },
] satisfies { prefix: TreatmentPrefix; label: string }[];

const doneNotDoneOptions = toRadioOptions(doneNotDoneValues);

/**
 * One row per treatment: status pills, then free-text operator and tooth
 * number. The text inputs keep visible labels so a filled-in value still says
 * what it is once its placeholder is gone.
 */
export function TreatmentProvidedSection({
  form,
}: {
  form: DentalConsultationFormApi;
}) {
  return (
    <FormSection title="Treatment Provided">
      <div className="divide-y divide-slate-100">
        {treatments.map(({ prefix, label }) => (
          <div
            key={prefix}
            className="grid grid-cols-1 gap-x-4 gap-y-2 py-3 md:grid-cols-[minmax(0,1.2fr)_1fr_1fr] md:items-end"
          >
            <form.AppField name={`${prefix}Status`}>
              {(field) => (
                <TypedRadioField
                  field={field}
                  label={label}
                  options={doneNotDoneOptions}
                  inline
                />
              )}
            </form.AppField>
            <form.AppField name={`${prefix}Operator`}>
              {(field) => (
                <field.TextField
                  label={`${label} operator`}
                  type="text"
                  placeholder="e.g. Dr Lim"
                  maxLength={DENTAL_TEXT_MAX}
                />
              )}
            </form.AppField>
            <form.AppField name={`${prefix}ToothNumber`}>
              {(field) => (
                <field.TextField
                  label={`${label} tooth no.`}
                  type="text"
                  placeholder="e.g. 36, 46"
                  maxLength={DENTAL_TEXT_MAX}
                />
              )}
            </form.AppField>
          </div>
        ))}
      </div>
    </FormSection>
  );
}
