import { RHFInput } from "./RHF/RHFInput";
import { RHFTextArea } from "./RHF/RHFTextArea";
import TruncatedText from "./TruncatedText";
import { RegisterOptions } from "react-hook-form";

interface EditableCellProps {
  value: string | number | undefined;
  name: string;
  label?: string;
  type: "text" | "number";
  isEditing: boolean;
  registerOptions?: RegisterOptions;
  /**
   * Edit long free-text fields (such as remarks) in a short, scrollable
   * `<textarea>` instead of a single-line input. When viewing, the value
   * still wraps fully within the table cell.
   */
  multiline?: boolean;
  maxLength?: number;
  /**
   * When viewing, show the value on one line, cut off with an ellipsis, and
   * let the user click it to see the full text. For fixed-width tables.
   */
  truncate?: boolean;
}

// Shared default so the prop reference stays stable across renders.
const DEFAULT_REGISTER_OPTIONS: RegisterOptions = {};

export default function EditableCell({
  value,
  name,
  label = "",
  type,
  isEditing,
  registerOptions = DEFAULT_REGISTER_OPTIONS,
  multiline = false,
  maxLength,
  truncate = false,
}: EditableCellProps) {
  if (isEditing) {
    return multiline ? (
      <RHFTextArea
        name={name}
        label={label}
        rows={2}
        registerOptions={registerOptions}
        maxLength={maxLength}
      />
    ) : (
      <RHFInput
        type={type}
        name={name}
        label={label}
        registerOptions={registerOptions}
        maxLength={maxLength}
      />
    );
  }

  if (truncate) {
    return <TruncatedText text={String(value ?? "")} />;
  }

  return <>{value}</>;
}
