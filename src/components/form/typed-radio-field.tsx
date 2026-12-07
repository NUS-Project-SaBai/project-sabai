"use client";

import { useId } from "react";
import { useSelector, type AnyFieldApi } from "@tanstack/react-form";
import { cn } from "cn";
import { FieldMessage, RequiredMark, fieldLabelClassName } from "./fields";
import { choiceChipClassName, choiceGroupClassName } from "./choice-styles";

export type TypedRadioValue = string | number | boolean;

export type TypedRadioOption<T extends TypedRadioValue = TypedRadioValue> = {
  label: string;
  value: T;
};

/** Turns enum values into radio options labelled in sentence case. */
export const toRadioOptions = <T extends string>(
  values: readonly T[],
): TypedRadioOption<T>[] =>
  values.map((value) => ({
    label: value.charAt(0).toUpperCase() + value.slice(1),
    value,
  }));

export const yesNoRadioOptions: TypedRadioOption<boolean>[] = [
  { label: "Yes", value: true },
  { label: "No", value: false },
];

/** For boolean columns where `true` means the finding is present. */
export const absentPresentRadioOptions: TypedRadioOption<boolean>[] = [
  { label: "Absent", value: false },
  { label: "Present", value: true },
];

/**
 * A single-choice answer as a row of segmented chips that stores each
 * option's typed value (e.g. booleans), unlike the string-only
 * `RadioGroupField`. Native radios underneath, so arrow keys move between
 * options. With `clearable`, clicking or tapping the selected option again
 * clears the answer to `null`; Space on it keeps it (Space selects).
 */
export function TypedRadioField<T extends TypedRadioValue>({
  field,
  label,
  options,
  isRequired = false,
  clearable = false,
  className,
  labelClassName,
}: {
  field: AnyFieldApi;
  label: string;
  options: readonly TypedRadioOption<T>[];
  isRequired?: boolean;
  clearable?: boolean;
  className?: string;
  labelClassName?: string;
}) {
  const errors = useSelector(field.store, (state) => state.meta.errors);
  const labelId = useId();
  const messageId = `${labelId}-message`;
  const hasError = errors.length > 0;
  const value = field.state.value as T | null | undefined;

  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <span id={labelId} className={cn(fieldLabelClassName, labelClassName)}>
        {label}
        <RequiredMark isRequired={isRequired} />
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-describedby={hasError ? messageId : undefined}
        aria-invalid={hasError || undefined}
        className={choiceGroupClassName(hasError)}
      >
        {options.map((option) => {
          const isSelected = value === option.value;
          return (
            <label
              key={String(option.value)}
              className={choiceChipClassName(isSelected)}
            >
              <input
                type="radio"
                name={field.name}
                value={String(option.value)}
                checked={isSelected}
                onChange={() => field.handleChange(option.value)}
                onClick={(event) => {
                  // A click on the checked radio fires no change event. Space
                  // also "clicks" it, with `detail` 0: only a pointer clears.
                  if (clearable && isSelected && event.detail > 0)
                    field.handleChange(null);
                }}
                onBlur={field.handleBlur}
                className="sr-only"
              />
              {option.label}
            </label>
          );
        })}
      </div>
      <FieldMessage id={messageId} errors={errors} />
    </div>
  );
}
