import { trpc } from "@/utils/trpc";
import Modal from "@/components/interactive/Modal";
import type { VillageCode } from "@/db/schema/villageCodes";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import ModalToast from "@/components/interactive/ModalToast";
import { useFormMutation } from "@/hooks/useFormMutation";
import { useMachine } from "@/lib/machines/machine";
import {
  canCloseDialog,
  canSubmitDialog,
  OPEN_DIALOG,
  saveDialogMachine,
} from "@/lib/machines/saveDialog";

export default function DeleteModal({
  code,
  onClose,
}: {
  onClose: () => void;
  code: VillageCode;
}) {
  const utils = trpc.useUtils();
  const [dialog, send] = useMachine(saveDialogMachine, OPEN_DIALOG);
  const canClose = canCloseDialog(dialog);
  const requestClose = () => {
    if (canClose) onClose();
  };
  const deleteMutation = useFormMutation<{ id: number }>(
    trpc.villageCodesRouter.delete.useMutation,
    {
      successMessage: "Village code deleted!",
      errorMessage:
        "Unable to delete village code. Check that there are no visits with this village code before deleting.",
      errorToast: { toasterId: "modal" },
      invalidate: () => utils.villageCodesRouter.list.invalidate(),
      onSuccess: () => {
        send({ type: "succeeded" });
        onClose();
      },
      onError: () => send({ type: "failed" }),
    },
  );

  const confirmDelete = () => {
    if (!canSubmitDialog(dialog)) return;
    send({ type: "submit" });
    deleteMutation.mutate({ id: code.id });
  };

  return (
    <Modal title="Confirm Deletion" onClose={requestClose} canClose={canClose}>
      <ModalToast />
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Code</dt>
        <dd className="font-mono font-semibold">{code.code}</dd>
        <dt className="text-muted-foreground">Name</dt>
        <dd>{code.name}</dd>
      </dl>
      <p className="mt-2 text-xs text-muted-foreground touch:text-sm">
        A code used by any visit cannot be deleted; hide it instead.
      </p>
      <div className="mt-4 flex flex-col-reverse gap-2 border-t border-border pt-3 sm:flex-row sm:justify-end">
        <Button variant="outline" disabled={!canClose} onClick={requestClose}>
          Cancel
        </Button>
        <Button
          variant="destructive"
          onClick={confirmDelete}
          disabled={!canSubmitDialog(dialog)}
        >
          <Trash2 aria-hidden />
          {dialog.kind === "saving" ? "Deleting..." : "Confirm"}
        </Button>
      </div>
    </Modal>
  );
}
