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
 * Field components for `useAppForm`. Each renders one labelled control wired
 * to its TanStack Form field, with the app's error display contract:
 * `aria-invalid` + `aria-describedby` + a red error line under the control.
 *
 * Usage — never import these directly; render them through the form:
 * ```tsx
 * <form.AppField
 *   name="email"
 *   children={(field) => <field.TextField label="Email" type="email" isRequired />}
 * />
 * ```
 *
 * Sizing follows the clinic-device floor: every control is at least 44px
 * tall and renders 16px text on every breakpoint, so iPhone/iPad Safari
 * never zooms on focus and touch targets stay comfortable.
 */

/** Values a dropdown option can hold; stored in form state as-is. */
export type DropdownValue = string | number | boolean;

export type DropdownOption<T extends DropdownValue = string> = {
  label: string;
  value: T;
  /** Renders the option as unavailable, e.g. a loading placeholder. */
  disabled?: boolean;
};

type RadioOption = { label: string; value: string };

/** Shared label + error scaffolding for the stacked field layout. */
function FieldShell({
  id,
  label,
  isRequired,
  className,
  children,
}: {
  id: string;
  label?: string;
  isRequired?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {label && (
        <label htmlFor={id}>
          {label}
          <IsRequiredStar isRequired={isRequired ?? false} />
        </label>
      )}
      {children}
    </div>
  );
}

/** Renders the field's validation errors below a control. */
function FieldErrors({
  errorId,
  errors,
}: {
  errorId: string;
  errors: Array<unknown>;
}) {
  const messages = errors
    .map((error) =>
      typeof error === "string"
        ? error
        : (error as { message?: string } | undefined)?.message,
    )
    .filter(Boolean) as string[];

  if (messages.length === 0) return null;

  return (
    <p id={errorId} className="mt-1 text-sm text-red-700">
      {messages.join(", ")}
    </p>
  );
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
  const field = useFieldContext<string>();
  const errors = useSelector(field.store, (state) => state.meta.errors);
  // A form can render the same field name more than once (e.g. medication
  // stock rows), so the name alone can't link the label to the control.
  const id = useId();
  const errorId = `${id}-error`;
  const hasError = errors.length > 0;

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
  const field = useFieldContext<number>();
  const errors = useSelector(field.store, (state) => state.meta.errors);
  const id = useId();
  const errorId = `${id}-error`;
  const hasError = errors.length > 0;

  // Block the exponent characters <input type="number"> accepts but the app
  // does not want ("e"/"E"), on keydown and on paste.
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
  const field = useFieldContext<string>();
  const errors = useSelector(field.store, (state) => state.meta.errors);
  const id = useId();
  const errorId = `${id}-error`;
  const hasError = errors.length > 0;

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
  const field = useFieldContext<T>();
  const errors = useSelector(field.store, (state) => state.meta.errors);
  const id = useId();
  const errorId = `${id}-error`;
  const hasError = errors.length > 0;

  // The Radix select reports chosen items as strings; map back to the
  // option's original value so numbers/booleans stay typed in form state.
  const handleChange = (itemValue: string) => {
    const option = dropdownOptions.find(
      (candidate) => String(candidate.value) === itemValue,
    );
    field.handleChange((option ? option.value : "") as T);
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
        value={
          field.state.value == null || field.state.value === ("" as T)
            ? ""
            : String(field.state.value)
        }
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
  const field = useFieldContext<string>();
  const errors = useSelector(field.store, (state) => state.meta.errors);
  const id = useId();
  const errorId = `${id}-error`;
  const hasError = errors.length > 0;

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
        onValueChange={(value) => field.handleChange(value)}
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
  const field = useFieldContext<boolean>();
  const errors = useSelector(field.store, (state) => state.meta.errors);
  const id = useId();
  const errorId = `${id}-error`;
  const hasError = errors.length > 0;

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
      {hasError && <FieldErrors errorId={errorId} errors={errors} />}
    </div>
  );
}
