import { cn } from "cn";
import { AppPanel } from "@/components/app/AppPanel";
import { dentalSection } from "@/components/dental/sections";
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

const ROW_GRID =
  "md:grid-cols-[7rem_auto_minmax(0,1fr)_minmax(0,1fr)] md:items-center md:gap-x-3";

/**
 * One row per treatment: a table on wide screens (column headers, labels for
 * screen readers only), stacked with visible labels on phones so a filled
 * value still says what it is.
 */
export function TreatmentProvidedSection({
  form,
}: {
  form: DentalConsultationFormApi;
}) {
  return (
    <AppPanel
      id="treatment-provided"
      title={dentalSection("treatment-provided").title}
      flush
    >
      <div
        aria-hidden
        className={cn(
          ROW_GRID,
          "hidden border-b border-border bg-stripe px-3 py-1 text-xs font-semibold text-muted-foreground md:grid",
        )}
      >
        <span>Treatment</span>
        <span>Status</span>
        <span>Operator</span>
        <span>Tooth no.</span>
      </div>
      {treatments.map(({ prefix, label }) => (
        <div
          key={prefix}
          className={cn(
            ROW_GRID,
            "grid grid-cols-1 gap-2 border-b border-border px-3 py-2 last:border-b-0 sm:grid-cols-2",
          )}
        >
          <form.AppField name={`${prefix}Status`}>
            {(field) => (
              <TypedRadioField
                field={field}
                label={label}
                options={doneNotDoneOptions}
                clearable
                // The label and chips become the row's first two cells.
                className="sm:col-span-2 md:contents"
                labelClassName="text-sm font-bold md:self-center"
              />
            )}
          </form.AppField>
          <form.AppField name={`${prefix}Operator`}>
            {(field) => (
              <field.TextField
                label={`${label} operator`}
                labelClassName="md:sr-only"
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
                labelClassName="md:sr-only"
                type="text"
                placeholder="e.g. 36, 46"
                maxLength={DENTAL_TEXT_MAX}
              />
            )}
          </form.AppField>
        </div>
      ))}
    </AppPanel>
  );
}
