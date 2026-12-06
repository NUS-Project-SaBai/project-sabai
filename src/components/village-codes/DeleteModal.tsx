import { trpc } from "@/utils/trpc";
import Modal from "@/components/interactive/Modal";
import type { VillageCode } from "@/db/schema/villageCodes";
import { Button } from "@/components/interactive/Button/Button";
import ModalToast from "@/components/interactive/ModalToast";
import { useFormMutation } from "@/hooks/useFormMutation";

export default function DeleteModal({
  code,
  onClose,
}: {
  onClose: () => void;
  code: VillageCode;
}) {
  const utils = trpc.useUtils();
  const deleteMutation = useFormMutation<{ id: number }>(
    trpc.villageCodesRouter.delete.useMutation,
    {
      successMessage: "Village code deleted!",
      errorMessage:
        "Unable to delete village code. Check that there are no visits with this village code before deleting.",
      errorToast: { toasterId: "modal" },
      invalidate: () => utils.villageCodesRouter.list.invalidate(),
      onSuccess: onClose,
    },
  );

  return (
    <Modal title="Confirm Deletion" onClose={onClose}>
      <ModalToast />
      <p>Code: {code.code}</p>
      <p>Name: {code.name}</p>

      <div className="flex gap-2 justify-center">
        <Button
          onClick={onClose}
          colour="red"
          title="Cancel"
          className="w-full"
        />
        <Button
          onClick={() => deleteMutation.mutate({ id: code.id })}
          disabled={deleteMutation.isPending}
          colour="emerald"
          title={deleteMutation.isPending ? "Deleting..." : "Confirm"}
          className="w-full"
        />
      </div>
    </Modal>
  );
}
