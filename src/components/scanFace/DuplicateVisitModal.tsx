import { ReactNode } from "react";
import { Button } from "@/components/interactive/Button/Button";
import Modal from "@/components/interactive/Modal";
import type { DuplicateVisitConfirmation } from "./useRecentVisitGuard";

export interface DuplicateVisitModalProps {
  /** Confirmation data to show; when null the modal is not rendered. */
  confirmation: DuplicateVisitConfirmation | null;
  /** What the action will do, shown after the existing-visit sentence. */
  prompt: ReactNode;
  onCancel: () => void;
  onConfirm: () => void;
  /** Pending label for the Confirm button, e.g. "Creating...". */
  confirmLabel?: string;
  confirmDisabled?: boolean;
  cancelDisabled?: boolean;
}

/**
 * Shared "Duplicate Visit" confirmation shown when a patient already has a
 * recent visit. The caller owns the action that runs on confirm.
 */
export default function DuplicateVisitModal({
  confirmation,
  prompt,
  onCancel,
  onConfirm,
  confirmLabel = "Confirm",
  confirmDisabled = false,
  cancelDisabled = false,
}: DuplicateVisitModalProps) {
  if (confirmation === null) {
    return null;
  }

  return (
    <Modal title="Duplicate Visit" onClose={onCancel}>
      <p className="mb-6 text-slate-700">
        A visit already exists for this patient
        {confirmation.existingVisitDate && (
          <> at {confirmation.existingVisitDate.toLocaleTimeString()}</>
        )}
        . {prompt}
      </p>
      <div className="flex justify-end gap-3">
        <Button
          colour="white"
          title="Cancel"
          disabled={cancelDisabled}
          onClick={onCancel}
        />
        <Button
          colour="emerald"
          title={confirmLabel}
          disabled={confirmDisabled}
          onClick={onConfirm}
        />
      </div>
    </Modal>
  );
}
