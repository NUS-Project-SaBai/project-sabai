import { cn } from "cn";
import { useFieldContext } from "@/components/form/form-context";

/** Must be rendered inside a `<form.AppField>`. */
export function FormCheckbox({
  label,
  disabled = false,
  describedBy,
}: {
  label: string;
  disabled?: boolean;
  /** Id of an element describing the checkbox, e.g. why it is disabled. */
  describedBy?: string;
}) {
  const field = useFieldContext<boolean>();

  return (
    <label
      className={cn(
        "inline-flex min-h-8 items-center gap-2.5 text-sm font-semibold touch:min-h-11",
        disabled
          ? "cursor-not-allowed text-muted-foreground"
          : "cursor-pointer",
      )}
    >
      <input
        type="checkbox"
        disabled={disabled}
        aria-describedby={describedBy}
        className="size-4 cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-50 touch:size-5"
        checked={field.state.value === true}
        onChange={(event) => field.handleChange(event.target.checked)}
        onBlur={field.handleBlur}
      />
      {label}
    </label>
  );
}
