import Modal from "@/components/interactive/Modal";
import { Button } from "@/components/interactive/Button/Button";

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
    <Modal title="Confirm Rejection?" onClose={onCancel}>
      <table>
        <tbody>
          <tr>
            <td className="pr-4 align-top">Medication:</td>
            <td>{medication}</td>
          </tr>
          <tr>
            <td className="pr-4 align-top">Quantity:</td>
            <td>{quantity}</td>
          </tr>
          <tr>
            <td className="pr-4 align-top">Dosage:</td>
            <td className="whitespace-normal">{dosageInstructions}</td>
          </tr>
        </tbody>
      </table>
      <div className="flex flex-row gap-2 mt-4">
        <Button
          onClick={onCancel}
          colour="red"
          title="Cancel"
          className="w-full"
        />
        <Button
          onClick={onConfirm}
          colour="emerald"
          disabled={isRejecting}
          title={isRejecting ? "Rejecting..." : "Confirm"}
          className="w-full"
        />
      </div>
    </Modal>
  );
}
