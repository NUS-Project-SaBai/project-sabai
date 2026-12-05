import type { ReactNode } from "react";
import Modal from "@/components/interactive/Modal";
import { Button } from "@/components/interactive/Button/Button";
import type { ButtonColour } from "@/components/interactive/Button/buttonStyles";

export type ConfirmDialogRow = [label: string, value: ReactNode];

export type ConfirmDialogProps = {
  /** Header text, e.g. "Confirm Deletion?" or "Confirm Rejection?". */
  title: string;
  /** Label/value pairs shown in the summary table. */
  rows: ConfirmDialogRow[];
  onConfirm: () => void;
  onCancel: () => void;
  /** Disables Confirm and swaps its label to `pendingTitle` while true. */
  isPending?: boolean;
  confirmTitle?: string;
  pendingTitle?: string;
  /** Colour of the Confirm button; use "red" for destructive actions. */
  confirmColour?: ButtonColour;
};

/**
 * Shared confirmation dialog: a titled `Modal`, a label/value summary table and
 * Cancel/Confirm actions. Used for deletes, rejections and other "are you sure"
 * prompts so every confirmation looks and behaves the same.
 *
 * While `isPending` is true the Confirm button is disabled, which prevents a
 * second submit from being fired before the request settles.
 */
export function ConfirmDialog({
  title,
  rows,
  onConfirm,
  onCancel,
  isPending = false,
  confirmTitle = "Confirm",
  pendingTitle = confirmTitle,
  confirmColour = "emerald",
}: ConfirmDialogProps) {
  return (
    <Modal title={title} onClose={onCancel}>
      <table>
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <td className="pr-4 align-top">{label}</td>
              <td className="whitespace-normal wrap-anywhere">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-4 flex flex-row gap-2">
        <Button
          onClick={onCancel}
          colour="red"
          title="Cancel"
          className="w-full"
        />
        <Button
          onClick={onConfirm}
          colour={confirmColour}
          disabled={isPending}
          title={isPending ? pendingTitle : confirmTitle}
          className="w-full"
        />
      </div>
    </Modal>
  );
}

export default ConfirmDialog;
