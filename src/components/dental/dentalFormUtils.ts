import type { RegisterOptions } from "react-hook-form";
import type { RadioOption } from "@/components/interactive/RHF/RHFRadio";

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

/**
 * Register options for a nullable text column: trims the input and stores a
 * blank one as `null`, so clearing the field clears the column.
 */
export const nullableTextOptions: RegisterOptions = {
  setValueAs: (value: string | null) => value?.trim() || null,
};
