import { clsx } from "clsx";
import { useFieldContext } from "@/components/form/form-context";

/**
 * **Important:** This component must be rendered inside a `<form.AppField>`.
 *
 * Checkbox with its label to the right, for the referral details sections.
 * Greyed out when disabled.
 * @param describedBy - id of an element describing the checkbox, e.g. a
 * tooltip explaining why it is disabled.
 */
export function FormCheckbox({
  label,
  disabled = false,
  describedBy,
}: {
  label: string;
  disabled?: boolean;
  describedBy?: string;
}) {
  const field = useFieldContext<boolean>();

  return (
    <label
      className={clsx(
        "inline-flex items-center gap-3 text-sm font-medium",
        disabled ? "cursor-not-allowed text-slate-400" : "cursor-pointer",
      )}
    >
      <input
        type="checkbox"
        disabled={disabled}
        aria-describedby={describedBy}
        className="h-4 w-4 cursor-pointer rounded border-gray-300 accent-blue-500 focus:ring-2 focus:ring-blue-400 disabled:cursor-not-allowed disabled:opacity-50"
        checked={field.state.value === true}
        onChange={(event) => field.handleChange(event.target.checked)}
        onBlur={field.handleBlur}
      />
      {label}
    </label>
  );
}
