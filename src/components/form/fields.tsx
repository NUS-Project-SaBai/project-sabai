"use client";

import { useId } from "react";
import { useSelector } from "@tanstack/react-form";
import { OctagonAlert } from "lucide-react";
import { cn } from "cn";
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
import { choiceChipClassName, choiceGroupClassName } from "./choice-styles";

/**
 * Field components for `useAppForm`; render them inside `<form.AppField>`.
 * Desktop is dense (32px controls, small bold labels); on phones and touch
 * screens the theme raises controls to 44px with 16px text so iOS Safari
 * never zooms on focus.
 */

export type DropdownValue = string | number | boolean;

export type DropdownOption<T extends DropdownValue = string> = {
  label: string;
  value: T;
  disabled?: boolean;
};

type RadioOption = { label: string; value: string };

/** Props every labelled field accepts. */
type LabelProps = {
  label?: string;
  isRequired?: boolean;
  /** Extra classes for the label, e.g. `sr-only` when a heading already says it. */
  labelClassName?: string;
  /** A line of help under the control (hidden while an error shows). */
  hint?: string;
};

/** The red star after a required field's label. */
export function RequiredMark({ isRequired }: { isRequired: boolean }) {
  if (!isRequired) return null;
  return (
    <>
      <span aria-hidden className="ml-0.5 text-destructive">
        *
      </span>
      <span className="sr-only"> (required)</span>
    </>
  );
}

/** Field label styling, shared with hand-built fields (e.g. choice groups). */
export const fieldLabelClassName =
  "text-xs leading-snug font-semibold text-foreground touch:text-sm";

function FieldShell({
  id,
  label,
  isRequired = false,
  labelClassName,
  unit,
  className,
  children,
}: LabelProps & {
  id: string;
  unit?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      {label && (
        <label htmlFor={id} className={cn(fieldLabelClassName, labelClassName)}>
          {label}
          {/* The unit is drawn inside the control; screen readers hear it here. */}
          {unit && <span className="sr-only"> ({unit})</span>}
          <RequiredMark isRequired={isRequired} />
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

/** The error line under a control, or its hint when there is no error. */
export function FieldMessage({
  id,
  errors,
  hint,
}: {
  id: string;
  errors: Array<unknown>;
  hint?: string;
}) {
  const messages = errorMessages(errors);
  if (messages.length > 0) {
    return (
      <p
        id={id}
        className="flex items-start gap-1 text-xs font-medium text-destructive touch:text-sm"
      >
        <OctagonAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        {messages.join(", ")}
      </p>
    );
  }
  if (!hint) return null;
  return (
    <p id={id} className="text-xs text-muted-foreground touch:text-sm">
      {hint}
    </p>
  );
}

/** The context field plus the ids that link its label and message line. */
function useBoundField<T>(hint?: string) {
  const field = useFieldContext<T>();
  const errors = useSelector(field.store, (state) => state.meta.errors);
  // A form can render the same field name more than once (e.g. medication
  // stock rows), so the name alone can't link the label to the control.
  const id = useId();
  const messageId = `${id}-message`;
  const hasError = errors.length > 0;
  return {
    field,
    errors,
    id,
    messageId,
    hasError,
    describedBy: hasError || hint ? messageId : undefined,
  };
}

/**
 * A unit ("cm", "mmHg") drawn inside the right edge of a control. The input
 * gets matching right padding so typed digits never run under it.
 */
function WithUnit({
  unit,
  children,
}: {
  unit?: string;
  children: React.ReactNode;
}) {
  if (!unit) return <>{children}</>;
  return (
    <div className="relative">
      {children}
      <span
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground touch:text-sm"
      >
        {unit}
      </span>
    </div>
  );
}

const unitPadding = (unit?: string) =>
  unit ? { paddingRight: `calc(${unit.length}ch + 1.25rem)` } : undefined;

/** Hides the spin buttons, which sit where people click to focus. */
const numericInputClassName =
  "tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:m-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:m-0 [&::-webkit-outer-spin-button]:appearance-none";

// type="number" accepts exponents ("1e3"); block typing or pasting them.
function numericHandlers(props: React.ComponentProps<"input">) {
  return {
    onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "e" || event.key === "E") event.preventDefault();
      props.onKeyDown?.(event);
    },
    onPaste: (event: React.ClipboardEvent<HTMLInputElement>) => {
      if (/[eE]/.test(event.clipboardData.getData("text")))
        event.preventDefault();
      props.onPaste?.(event);
    },
    // Scrolling the page over a focused field must not change a reading.
    onWheel: (event: React.WheelEvent<HTMLInputElement>) => {
      if (document.activeElement === event.currentTarget)
        event.currentTarget.blur();
      props.onWheel?.(event);
    },
  };
}

type InputFieldProps = Omit<React.ComponentProps<"input">, "name"> &
  LabelProps & {
    /** Shown inside the control's right edge, e.g. "cm". */
    unit?: string;
    inputClassName?: string;
  };

export function TextField({
  label,
  isRequired = false,
  labelClassName,
  hint,
  unit,
  className,
  inputClassName,
  ...props
}: InputFieldProps) {
  const { field, errors, id, messageId, hasError, describedBy } =
    useBoundField<string>(hint);

  return (
    <FieldShell
      id={id}
      label={label}
      isRequired={isRequired}
      labelClassName={labelClassName}
      unit={unit}
      className={className}
    >
      <WithUnit unit={unit}>
        <Input
          {...props}
          id={id}
          name={field.name}
          value={field.state.value ?? ""}
          onChange={(event) => field.handleChange(event.target.value)}
          onBlur={field.handleBlur}
          aria-invalid={hasError}
          aria-describedby={describedBy}
          className={inputClassName}
          style={unitPadding(unit)}
        />
      </WithUnit>
      <FieldMessage id={messageId} errors={errors} hint={hint} />
    </FieldShell>
  );
}

/**
 * A number stored as a number (`valueAsNumber`; a cleared field is `NaN`).
 * Use `DecimalField` when a cleared field must stay empty.
 */
export function NumberField({
  label,
  isRequired = false,
  labelClassName,
  hint,
  unit,
  className,
  inputClassName,
  ...props
}: InputFieldProps) {
  const { field, errors, id, messageId, hasError, describedBy } =
    useBoundField<number>(hint);

  return (
    <FieldShell
      id={id}
      label={label}
      isRequired={isRequired}
      labelClassName={labelClassName}
      unit={unit}
      className={className}
    >
      <WithUnit unit={unit}>
        <Input
          inputMode="numeric"
          {...props}
          {...numericHandlers(props)}
          type="number"
          id={id}
          name={field.name}
          value={field.state.value ?? ""}
          onChange={(event) => field.handleChange(event.target.valueAsNumber)}
          onBlur={field.handleBlur}
          aria-invalid={hasError}
          aria-describedby={describedBy}
          className={cn(numericInputClassName, inputClassName)}
          style={unitPadding(unit)}
        />
      </WithUnit>
      <FieldMessage id={messageId} errors={errors} hint={hint} />
    </FieldShell>
  );
}

/**
 * A number kept as the text in the field, so a cleared field stays "" (the
 * schema maps it to `null`) instead of `NaN`. Decimal keypad on phones.
 */
export function DecimalField({
  label,
  isRequired = false,
  labelClassName,
  hint,
  unit,
  className,
  inputClassName,
  ...props
}: InputFieldProps) {
  const { field, errors, id, messageId, hasError, describedBy } = useBoundField<
    string | number | null
  >(hint);

  return (
    <FieldShell
      id={id}
      label={label}
      isRequired={isRequired}
      labelClassName={labelClassName}
      unit={unit}
      className={className}
    >
      <WithUnit unit={unit}>
        <Input
          inputMode="decimal"
          step="any"
          {...props}
          {...numericHandlers(props)}
          type="number"
          id={id}
          name={field.name}
          value={field.state.value ?? ""}
          onChange={(event) => field.handleChange(event.target.value)}
          onBlur={field.handleBlur}
          aria-invalid={hasError}
          aria-describedby={describedBy}
          className={cn(numericInputClassName, inputClassName)}
          style={unitPadding(unit)}
        />
      </WithUnit>
      <FieldMessage id={messageId} errors={errors} hint={hint} />
    </FieldShell>
  );
}

export function TextareaField({
  label,
  isRequired = false,
  labelClassName,
  hint,
  className,
  ...props
}: Omit<React.ComponentProps<"textarea">, "name"> & LabelProps) {
  const { field, errors, id, messageId, hasError, describedBy } =
    useBoundField<string>(hint);

  return (
    <FieldShell
      id={id}
      label={label}
      isRequired={isRequired}
      labelClassName={labelClassName}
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
        aria-describedby={describedBy}
        className="min-h-14"
      />
      <FieldMessage id={messageId} errors={errors} hint={hint} />
    </FieldShell>
  );
}

export function SelectField<T extends DropdownValue = string>({
  label,
  dropdownOptions,
  isRequired = false,
  labelClassName,
  hint,
  className,
  placeholder = "Select an option",
}: LabelProps & {
  dropdownOptions: readonly DropdownOption<T>[];
  className?: string;
  placeholder?: string;
}) {
  const { field, errors, id, messageId, hasError, describedBy } =
    useBoundField<T>(hint);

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
      labelClassName={labelClassName}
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
          aria-describedby={describedBy}
          className="w-full bg-card"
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
      <FieldMessage id={messageId} errors={errors} hint={hint} />
    </FieldShell>
  );
}

/** A single string answer as a row of segmented chips. */
export function RadioGroupField({
  label,
  options,
  isRequired = false,
  labelClassName,
  hint,
  className,
}: LabelProps & {
  options: readonly RadioOption[];
  className?: string;
}) {
  const { field, errors, id, messageId, hasError, describedBy } =
    useBoundField<string>(hint);
  const labelId = `${id}-label`;
  const value = field.state.value ?? "";

  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      {label && (
        <span id={labelId} className={cn(fieldLabelClassName, labelClassName)}>
          {label}
          <RequiredMark isRequired={isRequired} />
        </span>
      )}
      <RadioGroup
        id={id}
        name={field.name}
        value={value}
        onValueChange={field.handleChange}
        onBlur={field.handleBlur}
        aria-labelledby={label ? labelId : undefined}
        aria-invalid={hasError}
        aria-describedby={describedBy}
        className={choiceGroupClassName(hasError)}
      >
        {options.map((option) => (
          <label
            key={option.value}
            className={choiceChipClassName(value === option.value)}
          >
            <RadioGroupItem value={option.value} className="sr-only" />
            {option.label}
          </label>
        ))}
      </RadioGroup>
      <FieldMessage id={messageId} errors={errors} hint={hint} />
    </div>
  );
}

export function CheckboxField({
  label,
  isRequired = false,
  hint,
  className,
  ...props
}: Omit<React.ComponentProps<"button">, "name"> &
  Omit<LabelProps, "label" | "labelClassName"> & {
    label: string;
  }) {
  const { field, errors, id, messageId, hasError, describedBy } =
    useBoundField<boolean>(hint);

  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <label
        htmlFor={id}
        className="flex min-h-8 cursor-pointer items-center gap-2 text-sm font-semibold text-foreground touch:min-h-11"
      >
        <Checkbox
          {...props}
          id={id}
          name={field.name}
          checked={field.state.value === true}
          onCheckedChange={(checked) => field.handleChange(checked === true)}
          onBlur={field.handleBlur}
          aria-invalid={hasError}
          aria-describedby={describedBy}
          className="touch:size-5"
        />
        <span>
          {label}
          <RequiredMark isRequired={isRequired} />
        </span>
      </label>
      <FieldMessage id={messageId} errors={errors} hint={hint} />
    </div>
  );
}
