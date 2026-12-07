import { ConfirmDialog } from "@/components/interactive/ConfirmDialog";
import { trpc } from "@/utils/trpc";
import { useFormMutation } from "@/hooks/useFormMutation";
import type { MedicationActiveIngredientsRouterListItem } from "@/utils/trpc-types";

/** Confirms and deletes an active ingredient; refused while brands use it. */
export default function DeleteIngredientDialog({
  ingredient,
  onClose,
}: {
  ingredient: MedicationActiveIngredientsRouterListItem;
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const deleteMutation = useFormMutation<{ id: number }>(
    trpc.medicationActiveIngredientsRouter.delete.useMutation,
    {
      successMessage: "Successfully deleted.",
      errorMessage:
        "Error! Check that there are no brands that depend on this active ingredient.",
      invalidate: () =>
        utils.medicationActiveIngredientsRouter.list.invalidate(),
      onSuccess: onClose,
      // Stays open on error so the reason (e.g. still in use) sits next to
      // what was being deleted; Cancel closes it.
    },
  );

  return (
    <ConfirmDialog
      title="Confirm Deletion?"
      rows={[
        ["Active Ingredient:", ingredient.name],
        ["Unit:", ingredient.unitOfMeasurement],
        ["Low at:", ingredient.fallBelow],
        ["Remarks:", ingredient.remarks],
      ]}
      isPending={deleteMutation.isPending}
      confirmTitle="Delete Ingredient"
      pendingTitle="Deleting..."
      confirmColour="red"
      onCancel={onClose}
      onConfirm={() => deleteMutation.mutate({ id: ingredient.id })}
    />
  );
}
