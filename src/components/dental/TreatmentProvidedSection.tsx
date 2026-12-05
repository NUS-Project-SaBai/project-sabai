import FormSection from "@/components/interactive/inputs/FormSection";
import { RHFInput } from "@/components/interactive/RHF/RHFInput";
import { RHFRadio, toOptions } from "@/components/interactive/RHF/RHFRadio";
import { nullableTextOptions } from "@/components/interactive/RHF/useRHFRegister";
import { doneNotDoneValues } from "@/lib/constants/dental";
import {
  type DentalTreatment,
  dentalTreatmentSchema,
  nullDefaults,
} from "@/lib/validation/dental";

export const treatmentProvidedDefaultValues = nullDefaults(
  dentalTreatmentSchema,
);

// `as const` keeps each prefix a literal, so the `satisfies` checks below
// catch a prefix that doesn't match a `DentalTreatment` column.
const treatments = [
  { prefix: "fluoride", label: "Fluoride" },
  { prefix: "sealant", label: "Sealant" },
  { prefix: "sdf", label: "SDF" },
  { prefix: "scaling", label: "Scaling" },
] as const;

const doneNotDoneOptions = toOptions(doneNotDoneValues);

/**
 * **Important:** Must be rendered inside a `FormProvider` whose values include
 * `DentalTreatment`.
 *
 * One row per treatment: status pills, then free-text operator and tooth
 * number. The text inputs keep their labels for screen readers but only show
 * placeholders, as each row already names the treatment.
 */
export function TreatmentProvidedSection() {
  return (
    <FormSection title="Treatment Provided">
      <div className="divide-y divide-slate-100">
        {treatments.map(({ prefix, label }) => (
          <div
            key={prefix}
            className="grid grid-cols-1 gap-x-4 gap-y-2 py-3 md:grid-cols-[minmax(0,1.2fr)_1fr_1fr] md:items-center"
          >
            <RHFRadio
              name={`${prefix}Status` satisfies keyof DentalTreatment}
              label={label}
              radioOptions={doneNotDoneOptions}
              inline
              className="flex flex-wrap items-center gap-x-3 [&>label]:w-20 [&>label]:font-semibold [&>p]:hidden"
            />
            <RHFInput
              name={`${prefix}Operator` satisfies keyof DentalTreatment}
              label={`${label} operator`}
              type="text"
              placeholder="Operator"
              maxLength={255}
              className="relative [&>label]:sr-only"
              registerOptions={nullableTextOptions}
            />
            <RHFInput
              name={`${prefix}ToothNumber` satisfies keyof DentalTreatment}
              label={`${label} tooth no.`}
              type="text"
              placeholder="Tooth no."
              maxLength={255}
              className="relative [&>label]:sr-only"
              registerOptions={nullableTextOptions}
            />
          </div>
        ))}
      </div>
    </FormSection>
  );
}
