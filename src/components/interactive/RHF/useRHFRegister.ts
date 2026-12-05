import { RegisterOptions, useFormContext } from "react-hook-form";
import { blankToNull } from "@/lib/validation/text";

/**
 * Register options for a nullable text column: trims the input and stores a
 * blank one as `null`, so clearing the field clears the column. Works with
 * any text-based RHF component (`RHFInput`, `RHFTextArea`).
 */
export const nullableTextOptions: RegisterOptions = {
  setValueAs: (value: string | null) => blankToNull(value),
};

export function useRHFRegister(
  name: string,
  label: string,
  isRequired: boolean = false,
  registerOptions: RegisterOptions = {},
) {
  const { register } = useFormContext();
  const registerProps = register(name, {
    required: { message: `Missing ${label}!`, value: isRequired },
    ...registerOptions,
  });
  return registerProps;
}
