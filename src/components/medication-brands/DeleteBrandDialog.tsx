import { ConfirmDialog } from "@/components/interactive/ConfirmDialog";
import { trpc } from "@/utils/trpc";
import { useFormMutation } from "@/hooks/useFormMutation";
import type { MedicationBrandRouterListWithActiveIngredientNameItem } from "@/utils/trpc-types";

/** Confirms and deletes a brand; the server refuses while stock uses it. */
export default function DeleteBrandDialog({
  brand,
  onClose,
}: {
  brand: MedicationBrandRouterListWithActiveIngredientNameItem;
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const deleteMutation = useFormMutation<{ id: number }>(
    trpc.medicationBrandRouter.delete.useMutation,
    {
      successMessage: "Successfully deleted.",
      errorMessage:
        "Error! Check that there are no stock records that depend on this brand.",
      invalidate: () =>
        utils.medicationBrandRouter.listWithActiveIngredientName.invalidate(),
      onSuccess: onClose,
      // Stays open on error so the reason (e.g. still in use) sits next to
      // what was being deleted; Cancel closes it.
    },
  );

  return (
    <ConfirmDialog
      title="Confirm Deletion?"
      rows={[
        ["Brand:", brand.name],
        ["Active Ingredient:", brand.activeIngredientName],
        ["Unit:", brand.unitOfMeasurement],
        ["Remarks:", brand.remarks],
      ]}
      isPending={deleteMutation.isPending}
      confirmTitle="Delete Brand"
      pendingTitle="Deleting..."
      confirmColour="red"
      onCancel={onClose}
      onConfirm={() => deleteMutation.mutate({ id: brand.id })}
    />
  );
}
