"use client";

import { useId } from "react";
import { useSelector, type AnyFieldApi } from "@tanstack/react-form";
import { clsx } from "clsx";
import { FaCheck } from "react-icons/fa";
import { IsRequiredStar } from "@/components/IsRequiredStar";

/** Values a radio option can hold; stored in form state as-is. */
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

const errorMessages = (errors: Array<unknown>): string[] =>
  errors
    .map((error) =>
      typeof error === "string"
        ? error
        : (error as { message?: string } | undefined)?.message,
    )
    .filter(Boolean) as string[];

/**
 * A radio group bound to a TanStack Form field. The shared kit's
 * `RadioGroupField` only stores strings, but several clinical columns are
 * booleans (Yes/No, Absent/Present) that must stay typed in form state, so
 * this field keeps the option's original value. Visual and ARIA behaviour
 * mirror the old `RHFRadio`: a native radio per option inside a labelled
 * `role="radiogroup"`.
 */
export function TypedRadioField<T extends TypedRadioValue>({
  field,
  label,
  options,
  isRequired = false,
  inline = false,
}: {
  field: AnyFieldApi;
  label: string;
  options: readonly TypedRadioOption<T>[];
  isRequired?: boolean;
  inline?: boolean;
}) {
  const errors = useSelector(field.store, (state) => state.meta.errors);
  const labelId = useId();
  const errorId = `${labelId}-error`;
  const messages = errorMessages(errors);
  const hasError = messages.length > 0;
  const value = field.state.value as T | null | undefined;

  return (
    <div>
      <label id={labelId}>
        {label}
        <IsRequiredStar isRequired={isRequired} />
      </label>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-describedby={hasError ? errorId : undefined}
        className={clsx([
          "gap-2 p-1",
          inline ? "flex flex-wrap" : "grid",
          !inline && "grid-cols-2 md:grid-cols-3 lg:grid-cols-4",
          hasError ? "rounded border border-red-400" : "",
        ])}
      >
        {options.map((option) => {
          const isSelected = value === option.value;
          return (
            <label
              key={String(option.value)}
              className={clsx([
                "flex w-fit cursor-pointer items-center gap-2 rounded border border-gray-300 px-4 py-2 hover:shadow has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue-400",
                isSelected
                  ? "border-blue-500 bg-blue-100 font-semibold"
                  : "bg-gray-50 text-gray-500",
              ])}
            >
              <input
                type="radio"
                name={field.name}
                value={String(option.value)}
                checked={isSelected}
                onChange={() => field.handleChange(option.value)}
                onBlur={field.handleBlur}
                className="sr-only"
              />
              {isSelected ? (
                <FaCheck className="h-3 w-3" aria-hidden="true" />
              ) : (
                <span className="h-3 w-3" aria-hidden="true" />
              )}
              <span>{option.label}</span>
            </label>
          );
        })}
      </div>
      <p id={errorId} className="min-h-6 text-red-700">
        {hasError ? messages.join(", ") : ""}
      </p>
    </div>
  );
}
