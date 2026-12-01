import Modal from "@/components/interactive/Modal";
import { Button } from "@/components/interactive/Button/Button";
import type { ReferralPartner } from "./types";

export default function DeleteConfirmModal({
  partner,
  onConfirm,
  onCancel,
  isDeleting = false,
}: {
  partner: ReferralPartner;
  onConfirm: () => void;
  onCancel: () => void;
  isDeleting?: boolean;
}) {
  return (
    <Modal title="Confirm Deletion?" onClose={onCancel}>
      <table>
        <tbody>
          <tr>
            <td className="pr-4">Name:</td>
            <td>{partner.name}</td>
          </tr>
          <tr>
            <td className="align-top">Remarks:</td>
            <td className="whitespace-normal break-words">{partner.remarks}</td>
          </tr>
          <tr>
            <td>Active:</td>
            <td>{partner.isActive ? "Yes" : "No"}</td>
          </tr>
        </tbody>
      </table>
      <div className="flex flex-row gap-2">
        <Button
          onClick={onCancel}
          colour="red"
          title="Cancel"
          className="w-full"
        />
        <Button
          onClick={onConfirm}
          colour="emerald"
          disabled={isDeleting}
          title={isDeleting ? "Deleting..." : "Confirm"}
          className="w-full"
        />
      </div>
    </Modal>
  );
}
