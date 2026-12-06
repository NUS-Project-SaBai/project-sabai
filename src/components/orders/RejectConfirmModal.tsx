import { ConfirmDialog } from "@/components/interactive/ConfirmDialog";

/**
 * Asks the pharmacist to confirm rejecting an order before its reserved stock
 * is returned to the shelf.
 */
export default function RejectConfirmModal({
  medication,
  quantity,
  dosageInstructions,
  onConfirm,
  onCancel,
  isRejecting = false,
}: {
  medication: string;
  /** e.g. "30 tablets". */
  quantity: string;
  dosageInstructions: string;
  onConfirm: () => void;
  onCancel: () => void;
  isRejecting?: boolean;
}) {
  return (
    <ConfirmDialog
      title="Confirm Rejection?"
      rows={[
        ["Medication:", medication],
        ["Quantity:", quantity],
        ["Dosage:", dosageInstructions],
      ]}
      isPending={isRejecting}
      pendingTitle="Rejecting..."
      confirmColour="red"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
