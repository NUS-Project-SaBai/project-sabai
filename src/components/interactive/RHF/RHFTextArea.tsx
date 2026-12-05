import {
  DetailedHTMLProps,
  HTMLAttributes,
  TextareaHTMLAttributes,
  useId,
} from "react";
import { RegisterOptions, useFormContext } from "react-hook-form";
import { useRHFRegister } from "./useRHFRegister";
import { IsRequiredStar } from "@/components/IsRequiredStar";
import { clsx } from "clsx";

type RHFTextAreaProps = {
  name: string;
  label: string;
  isRequired?: boolean;
  className?: DetailedHTMLProps<
    HTMLAttributes<HTMLDivElement>,
    HTMLDivElement
  >["className"];
  registerOptions?: RegisterOptions;
  textAreaRows?: number;
} & DetailedHTMLProps<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  HTMLTextAreaElement
>;

/**
 * **Important:** This component must be used within a `FormProvider` context.
 *
 * A React form component that wraps a textarea element with React Hook Form integration.
 *
 * @param {string} name - The field name for form registration
 * @param {string} label - The label text displayed above the textarea
 * @param {boolean} [isRequired=false] - Whether the field is required for form validation
 * @param {string} [className=""] - Additional CSS classes to apply to the wrapper div
 * @param {RegisterOptions} [registerOptions={}] - React Hook Form register options for validation rules
 * @param {number} [textAreaRows] - Visible height of the textarea in rows (the `rows` attribute)
 * @param {React.TextareaHTMLAttributes<HTMLTextAreaElement>} props - Standard HTML textarea attributes
 *
 * @example
 * ```tsx
 * <RHFTextArea
 *   name="description"
 *   label="Description"
 *   isRequired={true}
 * />
 * ```
 */
export function RHFTextArea({
  name,
  label,
  isRequired = false,
  className = "",
  registerOptions = {},
  textAreaRows,
  ...props
}: RHFTextAreaProps) {
  const registerProps = useRHFRegister(
    name,
    label,
    isRequired,
    registerOptions,
  );

  const { formState } = useFormContext();
  const fieldError = formState?.errors[name];
  // A form can render the same field name more than once, so the name alone
  // can't be the id that links the label to the textarea.
  const id = useId();
  const errorId = `${id}-error`;
  const describedBy =
    [props["aria-describedby"], fieldError ? errorId : undefined]
      .filter(Boolean)
      .join(" ") || undefined;
  return (
    <div className={clsx("flex flex-col gap-2", className)}>
      <label htmlFor={id}>
        {label}
        <IsRequiredStar isRequired={isRequired} />
      </label>
      <textarea
        {...registerProps}
        {...props}
        id={id}
        aria-invalid={!!fieldError}
        aria-describedby={describedBy}
        className={clsx([
          "border border-gray-300 rounded bg-white px-3 py-2 transition field-focus",
          fieldError && "border-red-400",
        ])}
        rows={textAreaRows}
      />
      <p id={errorId} className="min-h-6 text-red-700">
        {fieldError ? fieldError.message?.toString() : ""}
      </p>
    </div>
  );
}
