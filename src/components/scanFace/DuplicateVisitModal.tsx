import { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatShortVisitDate } from "@/lib/utils/visit";
import type { DuplicateVisitConfirmation } from "./useRecentVisitGuard";

export interface DuplicateVisitModalProps {
  /** Renders nothing when null. */
  confirmation: DuplicateVisitConfirmation | null;
  /** Who the visit is for; "This patient" when unknown. */
  patientName?: string;
  /** What the action will do, shown after the existing-visit sentence. */
  prompt: ReactNode;
  onCancel: () => void;
  onConfirm: () => void;
  confirmLabel?: string;
  confirmDisabled?: boolean;
  /** While the request is in flight: Cancel, Esc and the close button do nothing. */
  cancelDisabled?: boolean;
}

/** Asks before opening a second visit for someone who already has one. */
export default function DuplicateVisitModal({
  confirmation,
  patientName,
  prompt,
  onCancel,
  onConfirm,
  confirmLabel = "Start Another Visit",
  confirmDisabled = false,
  cancelDisabled = false,
}: DuplicateVisitModalProps) {
  if (confirmation === null) {
    return null;
  }

  const date = confirmation.existingVisitDate;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !cancelDisabled) onCancel();
      }}
    >
      <DialogContent
        className="gap-3 sm:max-w-md"
        showCloseButton={!cancelDisabled}
      >
        <DialogHeader className="pr-10">
          <DialogTitle className="font-bold">Visit already started</DialogTitle>
          <DialogDescription className="text-foreground">
            {patientName ?? "This patient"} already has a visit
            {date ? <> from {formatShortVisitDate(date)}</> : null}. {prompt}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="mt-1">
          <Button
            variant="outline"
            disabled={cancelDisabled}
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button disabled={confirmDisabled} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
