import { useId } from "react";
import { IsRequiredStar } from "@/components/IsRequiredStar";
import { Controller, useFormContext } from "react-hook-form";
import { clsx } from "clsx";
import { FaChevronDown } from "react-icons/fa";

/** Values an option can hold; they are stored in form state as-is. */
export type DropdownValue = string | number | boolean;

export type DropdownOption<T extends DropdownValue = string> = {
  label: string;
  value: T;
  /** Renders a native disabled option, e.g. a loading placeholder. */
  disabled?: boolean;
};

type RHFDropdownProps<T extends DropdownValue = string> = {
  name: string;
  label?: string;
  dropdownOptions: readonly DropdownOption<T>[];
  isRequired?: boolean;
  className?: string;
  placeholder?: string;
};

/**
 * **Important:** This component must be used within a `FormProvider` context.
 *
 * A React form component that wraps a native `<select>` element with React Hook Form integration.
 *
 * Using the native element means the option list is rendered by the browser, so it is
 * never clipped by modals or scroll containers, and keyboard navigation works out of the box.
 *
 * The selected option's `value` is stored in form state unchanged, so options can
 * hold numbers or booleans directly (no string round-tripping). The generic
 * defaults to `string`, so existing string-only call sites need no changes.
 *
 * @param {string} name - The name of the form field for registration
 * @param {string} [label] - The label text displayed above the dropdown
 * @param {DropdownOption[]} dropdownOptions - Array of options with label and value properties
 * @param {boolean} [isRequired=false] - Whether the field is required for form submission
 * @param {string} [className=""] - Additional CSS classes to apply to the wrapper div
 * @param {string} [placeholder="Select an option"] - Placeholder text shown when no option is selected
 *
 * @example
 * ```tsx
 * const options = [
 *   { label: 'Option 1', value: 'opt1' },
 *   { label: 'Option 2', value: 'opt2' },
 * ];
 *
 * <RHFDropdown
 *   name="category"
 *   label="Category"
 *   dropdownOptions={options}
 *   isRequired={true}
 *   placeholder="Choose a category"
 * />
 *
 * // Numeric ids are stored as numbers.
 * <RHFDropdown<number>
 *   name="activeIngredientId"
 *   label="Active Ingredient"
 *   dropdownOptions={ingredients.map(({ id, name }) => ({ value: id, label: name }))}
 * />
 * ```
 */
export function RHFDropdown<T extends DropdownValue = string>({
  name,
  label,
  dropdownOptions,
  isRequired = false,
  className = "",
  placeholder = "Select an option",
}: RHFDropdownProps<T>) {
  const formContext = useFormContext();
  // A form can render the same field name more than once (e.g. medication stock rows),
  // so the name alone can't be used as the id that links the label to the select.
  const id = useId();

  if (!formContext) {
    throw new Error("RHFDropdown must be used within a FormProvider context");
  }

  const { control, formState } = formContext;
  const fieldError = formState?.errors[name];
  const errorId = `${id}-error`;

  return (
    <div className={clsx("flex flex-col gap-2", className)}>
      <label htmlFor={id}>
        {label}
        <IsRequiredStar isRequired={isRequired} />
      </label>
      <div className="relative">
        <Controller
          name={name}
          control={control}
          defaultValue=""
          rules={{
            required: isRequired ? `Missing ${label}!` : false,
          }}
          render={({ field: { value, onChange, onBlur, ref } }) => {
            // A placeholder is shown only while the field is unanswered.
            const hasValue = value !== "" && value != null;
            return (
              <select
                id={id}
                name={name}
                ref={ref}
                value={hasValue ? String(value) : ""}
                onChange={(e) => {
                  // Map the DOM string back to the option's original value.
                  const option = dropdownOptions.find(
                    (candidate) => String(candidate.value) === e.target.value,
                  );
                  onChange(option ? option.value : "");
                }}
                onBlur={onBlur}
                aria-invalid={!!fieldError}
                aria-describedby={fieldError ? errorId : undefined}
                className={clsx([
                  "w-full cursor-pointer appearance-none truncate rounded border bg-white py-2 pl-4 pr-10 transition field-focus",
                  fieldError
                    ? "border-red-400"
                    : "border-gray-300 hover:border-gray-400",
                  !hasValue && "text-gray-500",
                ])}
              >
                {/* Only shown until a choice is made, so it can't be picked as a value. */}
                {!hasValue && (
                  <option value="" disabled>
                    {placeholder}
                  </option>
                )}
                {dropdownOptions.map((option) => (
                  <option
                    key={String(option.value)}
                    value={String(option.value)}
                    disabled={option.disabled}
                    className="text-gray-900"
                  >
                    {option.label}
                  </option>
                ))}
              </select>
            );
          }}
        />
        <FaChevronDown
          aria-hidden
          className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-600"
        />
      </div>
      {fieldError && (
        <p id={errorId} className="min-h-6 text-red-700">
          {fieldError.message?.toString()}
        </p>
      )}
    </div>
  );
}
