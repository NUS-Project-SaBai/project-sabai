import Modal from "@/components/interactive/Modal";
import { Button } from "@/components/ui/button";

/**
 * Shown in place of a row's dialog when the row has left the list since the
 * dialog opened (deleted, or split away by an order), so nothing is saved
 * against a row that no longer exists.
 */
export function RowGoneDialog({
  title,
  message,
  onClose,
}: {
  title: string;
  message: string;
  onClose: () => void;
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <p role="alert" className="mb-4 text-sm">
        {message}
      </p>
      <div className="flex justify-end">
        <Button type="button" onClick={onClose}>
          Close
        </Button>
      </div>
    </Modal>
  );
}
