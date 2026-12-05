/**
 * The field components a TanStack Form field exposes through `form.AppField`.
 * Typed structurally so any row form can hand its bound field to the cell.
 */
export type EditableCellField = {
  TextField: React.ComponentType<{ label?: string; maxLength?: number }>;
  NumberField: React.ComponentType<{ label?: string; maxLength?: number }>;
  TextareaField: React.ComponentType<{
    label?: string;
    maxLength?: number;
    rows?: number;
  }>;
};

interface EditableCellProps {
  value: string | number | null | undefined;
  /**
   * The bound TanStack Form field. Validation lives on the form's zod schema
   * (`validators.onChange`), so the old `registerOptions` prop is gone.
   */
  field: EditableCellField;
  label?: string;
  type: "text" | "number";
  isEditing: boolean;
  /**
   * Edit long free-text fields (such as remarks) in a short, scrollable
   * `<textarea>` instead of a single-line input. When viewing, the value
   * still wraps fully within the table cell.
   */
  multiline?: boolean;
  maxLength?: number;
}

export default function EditableCell({
  value,
  field,
  label = "",
  type,
  isEditing,
  multiline = false,
  maxLength,
}: EditableCellProps) {
  if (!isEditing) {
    return <>{value}</>;
  }

  if (multiline) {
    return <field.TextareaField label={label} rows={2} maxLength={maxLength} />;
  }

  if (type === "number") {
    return <field.NumberField label={label} maxLength={maxLength} />;
  }

  return <field.TextField label={label} maxLength={maxLength} />;
}
