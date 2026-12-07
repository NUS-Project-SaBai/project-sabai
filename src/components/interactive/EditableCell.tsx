/** The field components a bound `form.AppField` field exposes. */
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
  field: EditableCellField;
  label?: string;
  type: "text" | "number";
  isEditing: boolean;
  /** Edit in a short textarea, e.g. for remarks. */
  multiline?: boolean;
  maxLength?: number;
  /**
   * When viewing, show the value on one line, cut off with an ellipsis, and
   * let the user click it to see the full text. For fixed-width tables.
   */
  truncate?: boolean;
}

export default function EditableCell({
  value,
  field,
  label = "",
  type,
  isEditing,
  multiline = false,
  maxLength,
  truncate = false,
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
