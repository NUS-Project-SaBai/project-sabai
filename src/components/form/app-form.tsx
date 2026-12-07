"use client";

import { createFormHook } from "@tanstack/react-form";
import { fieldContext, formContext, useFormContext } from "./form-context";
import {
  CheckboxField,
  DecimalField,
  NumberField,
  RadioGroupField,
  SelectField,
  TextareaField,
  TextField,
} from "./fields";
import { SaveButton } from "./save-bar";

/** Submits the form; shows a spinner while `onSubmit` is pending. */
function SubmitButton({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  const form = useFormContext();
  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(isSubmitting) => (
        <SaveButton label={label} saving={isSubmitting} className={className} />
      )}
    </form.Subscribe>
  );
}

/**
 * The form hook every form uses. Field names are type-checked against
 * `defaultValues`:
 *
 * ```tsx
 * const form = useAppForm({
 *   defaultValues: { email: "" },
 *   validators: { onChange: zodSchema },
 *   onSubmit: ({ value }) => save(value),
 * });
 *
 * <form.AppField name="email">
 *   {(field) => <field.TextField label="Email" isRequired />}
 * </form.AppField>
 * <form.AppForm>
 *   <form.SubmitButton label="Save" />
 * </form.AppForm>
 * ```
 */
export const { useAppForm, withForm } = createFormHook({
  fieldComponents: {
    TextField,
    NumberField,
    DecimalField,
    TextareaField,
    SelectField,
    RadioGroupField,
    CheckboxField,
  },
  formComponents: {
    SubmitButton,
  },
  fieldContext,
  formContext,
});

export type { DropdownOption } from "./fields";
export { KeyboardForm } from "./keyboard-form";
export { SaveBar, SaveButton } from "./save-bar";
