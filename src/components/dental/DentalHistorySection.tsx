import { AppPanel } from "@/components/app/AppPanel";
import { dentalSection } from "@/components/dental/sections";
import {
  TypedRadioField,
  toRadioOptions,
  yesNoRadioOptions,
  type TypedRadioOption,
  type TypedRadioValue,
} from "@/components/form/typed-radio-field";
import type { DentalConsultationFormApi } from "@/components/dental/DentalConsultationForm";
import {
  brushingFrequencyValues,
  sugarConsumptionValues,
  yesNoUnknownValues,
} from "@/lib/constants/dental";
import {
  type DentalHistory,
  DENTAL_TEXT_MAX,
  dentalHistorySchema,
  nullDefaults,
} from "@/lib/validation/dental";

export const dentalHistoryDefaultValues = nullDefaults(dentalHistorySchema);

const yesNoUnknownOptions = toRadioOptions(yesNoUnknownValues);

// Ordered to match the mockup's row-by-row reading order.
const historyFields: {
  name: Exclude<keyof DentalHistory, "otherDentalHistory">;
  label: string;
  options: TypedRadioOption<TypedRadioValue>[];
}[] = [
  {
    name: "previousDentalVisit",
    label: "Previous dental visit",
    options: yesNoUnknownOptions,
  },
  {
    name: "previousDentalTreatment",
    label: "Previous dental treatment",
    options: yesNoUnknownOptions,
  },
  { name: "toothache", label: "Toothache", options: yesNoRadioOptions },
  { name: "extraction", label: "Extraction", options: yesNoRadioOptions },
  {
    name: "dentalTrauma",
    label: "Dental trauma",
    options: yesNoRadioOptions,
  },
  {
    name: "currentToothache",
    label: "Current toothache",
    options: yesNoRadioOptions,
  },
  {
    name: "toothSensitivity",
    label: "Tooth sensitivity",
    options: yesNoRadioOptions,
  },
  {
    name: "bleedingGums",
    label: "Bleeding gums",
    options: yesNoRadioOptions,
  },
  {
    name: "brushingFrequency",
    label: "Brushing frequency",
    options: toRadioOptions(brushingFrequencyValues),
  },
  {
    name: "fluorideToothpaste",
    label: "Fluoride toothpaste",
    options: yesNoUnknownOptions,
  },
  {
    name: "sugarConsumption",
    label: "Sugar consumption",
    options: toRadioOptions(sugarConsumptionValues),
  },
];

export function DentalHistorySection({
  form,
}: {
  form: DentalConsultationFormApi;
}) {
  return (
    <AppPanel id="dental-history" title={dentalSection("dental-history").title}>
      <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
        {historyFields.map((field) => (
          <form.AppField key={field.name} name={field.name}>
            {(subField) => (
              <TypedRadioField
                field={subField}
                label={field.label}
                options={field.options}
                clearable
              />
            )}
          </form.AppField>
        ))}
      </div>
      <form.AppField name="otherDentalHistory">
        {(field) => (
          <field.TextField
            label="Other dental history (optional)"
            placeholder="e.g. braces, previous filling..."
            maxLength={DENTAL_TEXT_MAX}
            className="mt-3"
          />
        )}
      </form.AppField>
    </AppPanel>
  );
}
