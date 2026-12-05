"use client";

import { createFormHook } from "@tanstack/react-form";
import { Button } from "@/components/interactive/Button/Button";
import { fieldContext, formContext, useFormContext } from "./form-context";
import {
  CheckboxField,
  NumberField,
  RadioGroupField,
  SelectField,
  TextareaField,
  TextField,
} from "./fields";

function SubmitButton({
  label,
  pendingLabel,
  colour = "emerald",
  size = "medium",
}: {
  label: string;
  pendingLabel?: string;
  colour?: React.ComponentProps<typeof Button>["colour"];
  size?: React.ComponentProps<typeof Button>["size"];
}) {
  const form = useFormContext();
  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(isSubmitting) => (
        <Button
          type="submit"
          colour={colour}
          size={size}
          loading={isSubmitting}
          disabled={isSubmitting}
          title={isSubmitting ? (pendingLabel ?? label) : label}
        />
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
