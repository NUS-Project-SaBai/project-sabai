import { IsRequiredStar } from "@/components/IsRequiredStar";
import { clsx } from "clsx";
import { DetailedHTMLProps, HTMLAttributes, useId } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { FaCheck } from "react-icons/fa";

/** Values an option can hold; they are stored in form state as-is. */
export type RadioValue = string | number | boolean;

export type RadioOption<T extends RadioValue = RadioValue> = {
  label: string;
  value: T;
};

const capitalise = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1);

/** Turns enum values into radio options labelled in sentence case. */
export const toOptions = <T extends string>(
  values: readonly T[],
): RadioOption<T>[] =>
  values.map((value) => ({ label: capitalise(value), value }));

export const yesNoOptions: RadioOption<boolean>[] = [
  { label: "Yes", value: true },
  { label: "No", value: false },
];

/** For boolean columns where `true` means the finding is present. */
export const absentPresentOptions: RadioOption<boolean>[] = [
  { label: "Absent", value: false },
  { label: "Present", value: true },
];

type RHFRadioProps<T extends RadioValue> = {
  name: string;
  label: string;
  radioOptions: readonly RadioOption<T>[];
  isRequired?: boolean;
  className?: DetailedHTMLProps<
    HTMLAttributes<HTMLDivElement>,
    HTMLDivElement
  >["className"];
  numberOfColumns?: number;
  inline?: boolean;
};

/**
 * **Important:** This component must be used within a `FormProvider` context.
 *
 * A React form component that wraps a radio element with React Hook Form integration.
 *
 * Renders a set of radio button options in a responsive grid layout. The component
 * manages form state through React Hook Form's `Controller` and displays visual
 * feedback for selected options.
 *
 * The selected option's `value` is stored in form state unchanged, so options can
 * hold booleans or enum members directly (no string round-tripping). An unanswered
 * field holds `null`, which lines up with nullable DB columns.
 *
 * @param {string} name - The field name for form control registration
 * @param {string} label - The label text displayed above the radio group
 * @param {Array<{value: T, label: string}>} radioOptions - Array of radio button options with value and label
 * @param {boolean} [isRequired=false] - Whether the field is required; shows validation error if true
 * @param {string} [className=""] - Additional CSS classes to apply to the container
 * @param {number} [numberOfColumns] - Number of grid columns for the radio options. If undefined, defaults to responsive grid (2 cols, 3 md, 4 lg)
 * @param {boolean} [inline=false] - Lay options out in a wrapping row with an even gap instead of a grid. Ignores numberOfColumns.
 *
 * @example
 * const options = [
 *   { value: 'male', label: 'Male' },
 *   { value: 'female', label: 'Female' }
 * ];
 * <RHFRadio
 *   name="gender"
 *   label="Gender"
 *   radioOptions={options}
 *   isRequired={true}
 * />
 *
 * // Boolean column: form state holds `true` / `false` / `null`.
 * <RHFRadio
 *   name="toothache"
 *   label="Toothache"
 *   radioOptions={[
 *     { value: true, label: "Yes" },
 *     { value: false, label: "No" },
 *   ]}
 * />
 */
export function RHFRadio<T extends RadioValue>({
  name,
  label,
  radioOptions,
  isRequired = false,
  className = "",
  numberOfColumns = undefined,
  inline = false,
}: RHFRadioProps<T>) {
  const { control, formState } = useFormContext();
  const fieldError = formState?.errors[name];
  const labelId = useId();
  // Radio buttons are grouped by their `name` attribute, so each instance needs
  // its own even when the form field name is reused (e.g. repeated rows).
  const groupName = useId();
  const errorId = `${labelId}-error`;
  return (
    <div className={className}>
      <label id={labelId}>
        {label}
        <IsRequiredStar isRequired={isRequired} />
      </label>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-describedby={fieldError ? errorId : undefined}
        className={clsx([
          "gap-2 p-1",
          inline ? "flex flex-wrap" : "grid",
          !inline &&
            !numberOfColumns &&
            "grid-cols-2 md:grid-cols-3 lg:grid-cols-4",
          fieldError ? "border border-red-400 rounded" : "",
        ])}
        style={
          !inline && numberOfColumns
            ? {
                gridTemplateColumns: `repeat(${numberOfColumns}, minmax(0, 1fr))`,
              }
            : undefined
        }
      >
        <Controller
          name={name}
          control={control}
          defaultValue={null}
          rules={{
            // Not `required`: RHF treats a `false` value as missing, which
            // would reject a "No" answer on boolean fields.
            validate: isRequired
              ? (selected) => selected != null || `Missing ${label}!`
              : undefined,
          }}
          render={({ field: { value, onChange, onBlur, ref } }) => (
            <>
              {radioOptions.map((option, index) => {
                const isSelected = value === option.value;
                return (
                  // A native radio (visually hidden) inside a styled label gives
                  // correct radio semantics and Tab/arrow-key navigation for free.
                  <label
                    key={String(option.value)}
                    className={clsx([
                      "flex items-center gap-2 px-4 py-2 border border-gray-300 w-fit rounded hover:cursor-pointer hover:shadow has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue-400",
                      isSelected
                        ? "border-blue-500 bg-blue-100 font-semibold"
                        : "bg-gray-50 text-gray-500",
                    ])}
                  >
                    <input
                      // RHF focuses this ref when validation fails; any radio in
                      // the group reaches the others with the arrow keys.
                      ref={index === 0 ? ref : undefined}
                      type="radio"
                      name={groupName}
                      value={String(option.value)}
                      checked={isSelected}
                      onChange={() => onChange(option.value)}
                      onBlur={onBlur}
                      className="sr-only"
                    />
                    {isSelected ? (
                      <FaCheck className="w-3 h-3" aria-hidden="true" />
                    ) : (
                      <span className="w-3 h-3" aria-hidden="true" />
                    )}
                    <span>{option.label}</span>
                  </label>
                );
              })}
            </>
          )}
        />
      </div>
      <p id={errorId} className="min-h-6 text-red-700">
        {fieldError ? fieldError.message?.toString() : ""}
      </p>
    </div>
  );
}
