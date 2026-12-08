import FormSection from "@/components/interactive/inputs/FormSection";
import { RHFInput } from "@/components/interactive/RHF/RHFInput";
import { nullableTextOptions } from "@/components/interactive/RHF/useRHFRegister";
import {
  RHFRadio,
  type RadioOption,
  toOptions,
  yesNoOptions,
} from "@/components/interactive/RHF/RHFRadio";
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

const yesNoUnknownOptions = toOptions(yesNoUnknownValues);

/** Display labels keep the stored enum values; wording makes the per-day timeframe explicit. */
const brushingFrequencyOptions: RadioOption<
  (typeof brushingFrequencyValues)[number]
>[] = [
  { value: "once", label: "Once a day" },
  { value: "twice", label: "Twice a day" },
  { value: "3+ times", label: "3+ times a day" },
  { value: "occasionally", label: "Occasionally" },
  { value: "never", label: "Never" },
];

// Ordered to match the mockup's row-by-row reading order.
const historyFields: {
  name: Exclude<keyof DentalHistory, "otherDentalHistory">;
  label: string;
  options: RadioOption[];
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
  { name: "toothache", label: "Toothache", options: yesNoOptions },
  { name: "extraction", label: "Extraction", options: yesNoOptions },
  { name: "dentalTrauma", label: "Dental trauma", options: yesNoOptions },
  {
    name: "currentToothache",
    label: "Current toothache",
    options: yesNoOptions,
  },
  {
    name: "toothSensitivity",
    label: "Tooth sensitivity",
    options: yesNoOptions,
  },
  { name: "bleedingGums", label: "Bleeding gums", options: yesNoOptions },
  {
    name: "brushingFrequency",
    label: "How often do you brush your teeth?",
    options: brushingFrequencyOptions,
  },
  {
    name: "fluorideToothpaste",
    label: "Fluoride toothpaste",
    options: yesNoUnknownOptions,
  },
  {
    name: "sugarConsumption",
    label: "Sugar consumption",
    options: toOptions(sugarConsumptionValues),
  },
];

/**
 * **Important:** Must be rendered inside a `FormProvider` whose values include
 * `DentalHistory`.
 */
export function DentalHistorySection() {
  return (
    <FormSection
      title="Dental History"
      description="Past dental care, current symptoms and oral habits."
    >
      <div className="grid grid-cols-1 gap-x-6 gap-y-1 md:grid-cols-2 lg:grid-cols-3">
        {historyFields.map((field) => (
          <RHFRadio
            key={field.name}
            name={field.name}
            label={field.label}
            radioOptions={field.options}
            inline
          />
        ))}
      </div>
      <RHFInput
        name="otherDentalHistory"
        label="Other dental history (optional)"
        type="text"
        placeholder="e.g. braces, previous filling..."
        maxLength={DENTAL_TEXT_MAX}
        registerOptions={nullableTextOptions}
      />
    </FormSection>
  );
}
