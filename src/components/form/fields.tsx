"use client";

import { useId } from "react";
import { useSelector } from "@tanstack/react-form";
import { cn } from "cn";
import { IsRequiredStar } from "@/components/IsRequiredStar";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useFieldContext } from "./form-context";

/**
 * Field components for `useAppForm`; render them inside `<form.AppField>`.
 * Controls are at least 44px tall with 16px text so iOS Safari never zooms
 * on focus.
 */

export type DropdownValue = string | number | boolean;

export type DropdownOption<T extends DropdownValue = string> = {
  label: string;
  value: T;
  disabled?: boolean;
};

type RadioOption = { label: string; value: string };

function FieldShell({
  id,
  label,
  isRequired,
  className,
  children,
}: {
  id: string;
  label?: string;
  isRequired: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {label && (
        <label htmlFor={id}>
          {label}
          <IsRequiredStar isRequired={isRequired} />
        </label>
      )}
      {children}
    </div>
  );
}

/** Messages from a field's `meta.errors` (strings or zod issues). */
export const errorMessages = (errors: Array<unknown>): string[] =>
  errors
    .map((error) =>
      typeof error === "string"
        ? error
        : (error as { message?: string } | undefined)?.message,
    )
    .filter(Boolean) as string[];

function FieldErrors({
  errorId,
  errors,
}: {
  errorId: string;
  errors: Array<unknown>;
}) {
  const messages = errorMessages(errors);
  if (messages.length === 0) return null;

  return (
    <p id={errorId} className="mt-1 text-sm text-red-700">
      {messages.join(", ")}
    </p>
  );
}

/** The context field plus the ids that link its label and error line. */
function useBoundField<T>() {
  const field = useFieldContext<T>();
  const errors = useSelector(field.store, (state) => state.meta.errors);
  // A form can render the same field name more than once (e.g. medication
  // stock rows), so the name alone can't link the label to the control.
  const id = useId();
  return {
    field,
    errors,
    id,
    errorId: `${id}-error`,
    hasError: errors.length > 0,
  };
}

export function TextField({
  label,
  isRequired = false,
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "name"> & {
  label?: string;
  isRequired?: boolean;
}) {
  const { field, errors, id, errorId, hasError } = useBoundField<string>();

  return (
    <FieldShell
      id={id}
      label={label}
      isRequired={isRequired}
      className={className}
    >
      <Input
        {...props}
        id={id}
        name={field.name}
        value={field.state.value ?? ""}
        onChange={(event) => field.handleChange(event.target.value)}
        onBlur={field.handleBlur}
        aria-invalid={hasError}
        aria-describedby={hasError ? errorId : undefined}
        className={cn("h-11 text-base", hasError && "border-red-400")}
      />
      <FieldErrors errorId={errorId} errors={errors} />
    </FieldShell>
  );
}

export function NumberField({
  label,
  isRequired = false,
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "name"> & {
  label?: string;
  isRequired?: boolean;
}) {
  const { field, errors, id, errorId, hasError } = useBoundField<number>();

  // type="number" accepts exponents ("1e3"); block typing or pasting them.
  const blockExponentKeys = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "e" || event.key === "E") event.preventDefault();
    props.onKeyDown?.(event);
  };
  const blockExponentPaste = (
    event: React.ClipboardEvent<HTMLInputElement>,
  ) => {
    if (/[eE]/.test(event.clipboardData.getData("text")))
      event.preventDefault();
    props.onPaste?.(event);
  };

  return (
    <FieldShell
      id={id}
      label={label}
      isRequired={isRequired}
      className={className}
    >
      <Input
        {...props}
        type="number"
        id={id}
        name={field.name}
        value={field.state.value ?? ""}
        onChange={(event) => field.handleChange(event.target.valueAsNumber)}
        onBlur={field.handleBlur}
        onKeyDown={blockExponentKeys}
        onPaste={blockExponentPaste}
        aria-invalid={hasError}
        aria-describedby={hasError ? errorId : undefined}
        className={cn("h-11 text-base", hasError && "border-red-400")}
      />
      <FieldErrors errorId={errorId} errors={errors} />
    </FieldShell>
  );
}

export function TextareaField({
  label,
  isRequired = false,
  className,
  ...props
}: Omit<React.ComponentProps<"textarea">, "name"> & {
  label?: string;
  isRequired?: boolean;
}) {
  const { field, errors, id, errorId, hasError } = useBoundField<string>();

  return (
    <FieldShell
      id={id}
      label={label}
      isRequired={isRequired}
      className={className}
    >
      <Textarea
        {...props}
        id={id}
        name={field.name}
        value={field.state.value ?? ""}
        onChange={(event) => field.handleChange(event.target.value)}
        onBlur={field.handleBlur}
        aria-invalid={hasError}
        aria-describedby={hasError ? errorId : undefined}
        className={cn("min-h-11 text-base", hasError && "border-red-400")}
      />
      <FieldErrors errorId={errorId} errors={errors} />
    </FieldShell>
  );
}

export function SelectField<T extends DropdownValue = string>({
  label,
  dropdownOptions,
  isRequired = false,
  className,
  placeholder = "Select an option",
}: {
  label?: string;
  dropdownOptions: readonly DropdownOption<T>[];
  isRequired?: boolean;
  className?: string;
  placeholder?: string;
}) {
  const { field, errors, id, errorId, hasError } = useBoundField<T>();

  // Radix reports the chosen item as a string; map it back to the option's
  // typed value.
  const handleChange = (itemValue: string) => {
    const option = dropdownOptions.find(
      (candidate) => String(candidate.value) === itemValue,
    );
    field.handleChange((option?.value ?? "") as T);
  };

  return (
    <FieldShell
      id={id}
      label={label}
      isRequired={isRequired}
      className={className}
    >
      <Select
        name={field.name}
        value={String(field.state.value ?? "")}
        onValueChange={handleChange}
      >
        <SelectTrigger
          id={id}
          onBlur={field.handleBlur}
          aria-invalid={hasError}
          aria-describedby={hasError ? errorId : undefined}
          className={cn("h-11 w-full text-base", hasError && "border-red-400")}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {dropdownOptions.map((option) => (
            <SelectItem
              key={String(option.value)}
              value={String(option.value)}
              disabled={option.disabled}
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldErrors errorId={errorId} errors={errors} />
    </FieldShell>
  );
}

export function RadioGroupField({
  label,
  options,
  isRequired = false,
  className,
}: {
  label?: string;
  options: readonly RadioOption[];
  isRequired?: boolean;
  className?: string;
}) {
  const { field, errors, id, errorId, hasError } = useBoundField<string>();

  return (
    <FieldShell
      id={id}
      label={label}
      isRequired={isRequired}
      className={className}
    >
      <RadioGroup
        id={id}
        name={field.name}
        value={field.state.value ?? ""}
        onValueChange={field.handleChange}
        onBlur={field.handleBlur}
        aria-invalid={hasError}
        aria-describedby={hasError ? errorId : undefined}
        className="flex flex-col gap-2"
      >
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 cursor-pointer items-center gap-3 text-base"
          >
            <RadioGroupItem value={option.value} />
            {option.label}
          </label>
        ))}
      </RadioGroup>
      <FieldErrors errorId={errorId} errors={errors} />
    </FieldShell>
  );
}

export function CheckboxField({
  label,
  isRequired = false,
  className,
  ...props
}: Omit<React.ComponentProps<"button">, "name"> & {
  label: string;
  isRequired?: boolean;
}) {
  const { field, errors, id, errorId, hasError } = useBoundField<boolean>();

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label
        htmlFor={id}
        className="grid cursor-pointer grid-cols-[1fr_auto] items-center gap-4 rounded-md px-3 py-3 transition hover:bg-gray-50"
      >
        <span className="justify-self-start text-sm font-semibold text-gray-800">
          {label}
          <IsRequiredStar isRequired={isRequired} />
        </span>
        <Checkbox
          {...props}
          id={id}
          name={field.name}
          checked={field.state.value === true}
          onCheckedChange={(checked) => field.handleChange(checked === true)}
          onBlur={field.handleBlur}
          aria-invalid={hasError}
          aria-describedby={hasError ? errorId : undefined}
          className="justify-self-end"
        />
      </label>
      <FieldErrors errorId={errorId} errors={errors} />
    </div>
  );
}
