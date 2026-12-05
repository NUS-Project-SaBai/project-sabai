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
  type DropdownOption,
  type DropdownValue,
} from "./fields";

/**
 * The one form hook every Sa'bai form uses. It binds the app's field
 * components (in `fields.tsx`) to the shared contexts so forms stay terse and
 * type-safe:
 *
 * ```tsx
 * const form = useAppForm({
 *   defaultValues: { email: "", age: 0 },
 *   validators: { onChange: myZodSchema },   // zod 4 schema, replaces zodResolver
 *   onSubmit: ({ value }) => save(value),   // replaces handleSubmit(data)
 * });
 *
 * <form onSubmit={(e) => { e.preventDefault(); form.handleSubmit(); }}>
 *   <form.AppField name="email">
 *     {(field) => <field.TextField label="Email" type="email" isRequired />}
 *   </form.AppField>
 *   <form.AppField name="age">
 *     {(field) => <field.NumberField label="Age" isRequired />}
 *   </form.AppField>
 *   <form.AppForm>
 *     <form.SubmitButton label="Save" colour="emerald" />
 *   </form.AppForm>
 * </form>
 * ```
 *
 * Field names are type-checked against `defaultValues` — a typo is a
 * TypeScript error, not a silent bug.
 *
 * Replacements for the old react-hook-form idioms:
 * - `useWatch` / `form.watch(...)` → `useSelector(form.store, (s) => s.values.x)`
 * - `useFieldArray` → `<form.Field name="items" mode="array">` + `field.pushValue`
 * - section components sharing a form → `withForm` (exported below)
 */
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

export type { DropdownOption, DropdownValue };
