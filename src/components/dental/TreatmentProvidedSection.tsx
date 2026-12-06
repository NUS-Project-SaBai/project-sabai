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

const doneNotDoneOptions = toOptions(doneNotDoneValues);

/**
 * **Important:** Must be rendered inside a `FormProvider` whose values include
 * `DentalTreatment`.
 *
 * One row per treatment: status pills, then free-text operator and tooth
 * number. The text inputs keep visible labels so a filled-in value still says
 * what it is once its placeholder is gone.
 */
export function TreatmentProvidedSection() {
  return (
    <FormSection title="Treatment Provided">
      <div className="divide-y divide-slate-100">
        {treatments.map(({ prefix, label }) => (
          <div
            key={prefix}
            className="grid grid-cols-1 gap-x-4 gap-y-2 py-3 md:grid-cols-[minmax(0,1.2fr)_1fr_1fr] md:items-end"
          >
            <RHFRadio
              name={`${prefix}Status`}
              label={label}
              radioOptions={doneNotDoneOptions}
              inline
              className="flex flex-wrap items-center gap-x-3 [&>label]:w-20 [&>label]:font-semibold [&>p]:hidden"
            />
            <RHFInput
              name={`${prefix}Operator`}
              label={`${label} operator`}
              type="text"
              placeholder="e.g. Dr Lim"
              maxLength={255}
              registerOptions={nullableTextOptions}
            />
            <RHFInput
              name={`${prefix}ToothNumber`}
              label={`${label} tooth no.`}
              type="text"
              placeholder="e.g. 36, 46"
              maxLength={255}
              registerOptions={nullableTextOptions}
            />
          </div>
        ))}
      </div>
    </FormSection>
  );
}
