import { useState } from "react";
import { useSelector } from "@tanstack/react-form";
import toast from "react-hot-toast";
import { useAppForm } from "@/components/form/app-form";
import Modal from "@/components/interactive/Modal";
import ModalToast from "@/components/interactive/ModalToast";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import { useFormMutation } from "@/hooks/useFormMutation";
import {
  INGREDIENT_DEFAULT_VALUES,
  ingredientFormSchema,
  toIngredientFormValues,
  toIngredientPayload,
  toIngredientUpdatePayload,
  type IngredientFormValues,
} from "@/lib/validation/medicationActiveIngredients";
import type { MedicationActiveIngredientsRouterListItem } from "@/utils/trpc-types";

type Ingredient = MedicationActiveIngredientsRouterListItem;

/** Adds an active ingredient, or edits `ingredient` when one is given. */
export default function IngredientFormModal({
  ingredient,
  onClose,
}: {
  ingredient?: Ingredient;
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const invalidate = () =>
    utils.medicationActiveIngredientsRouter.list.invalidate();

  // What the dialog opened with; "changed" is measured against these.
  const [initialValues] = useState(
    () =>
      (ingredient
        ? toIngredientFormValues(ingredient)
        : {
            ...INGREDIENT_DEFAULT_VALUES,
            // The threshold starts empty on purpose; typing a value stores a number.
            fallBelow: undefined as unknown as number,
          }) as IngredientFormValues,
  );

  const form = useAppForm({
    defaultValues: initialValues,
    validators: { onChange: ingredientFormSchema },
    onSubmit: ({ value }) => {
      const values = ingredientFormSchema.parse(value);
      if (ingredient) {
        updateMutation.mutate(toIngredientUpdatePayload(ingredient.id, values));
      } else {
        createMutation.mutate(toIngredientPayload(values));
      }
    },
  });

  // Typing a change and then undoing it counts as unchanged.
  const isChanged = useSelector(
    form.store,
    (state) =>
      state.values.name !== initialValues.name ||
      state.values.unitOfMeasurement !== initialValues.unitOfMeasurement ||
      state.values.fallBelow !== initialValues.fallBelow ||
      (state.values.remarks ?? "") !== (initialValues.remarks ?? ""),
  );

  const createMutation = useFormMutation<IngredientFormValues>(
    trpc.medicationActiveIngredientsRouter.create.useMutation,
    {
      successMessage: "Successfully created!",
      errorMessage: "An error has occurred.",
      errorToast: { toasterId: "modal" },
      invalidate,
      onSuccess: onClose,
    },
  );

  const updateMutation = useFormMutation<IngredientFormValues & { id: number }>(
    trpc.medicationActiveIngredientsRouter.update.useMutation,
    {
      successMessage: "Successfully updated!",
      errorMessage: "An error has occurred.",
      errorToast: { toasterId: "modal" },
      invalidate,
      onSuccess: onClose,
    },
  );

  const isPending = ingredient
    ? updateMutation.isPending
    : createMutation.isPending;

  return (
    <Modal
      title={
        ingredient ? "Edit Active Ingredient" : "Add New Active Ingredient"
      }
      onClose={onClose}
    >
      <ModalToast />
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (ingredient && !isChanged) {
            toast.error("No form field changed!", { toasterId: "modal" });
            return;
          }
          void form.handleSubmit();
        }}
      >
        <form.AppField name="name">
          {(field) => <field.TextField label="Name" isRequired />}
        </form.AppField>
        <form.AppField name="unitOfMeasurement">
          {(field) => (
            <field.TextField
              label="Unit of Measurement"
              placeholder="e.g. tablets, mL"
              isRequired
            />
          )}
        </form.AppField>
        <form.AppField name="fallBelow">
          {(field) => (
            <div>
              <field.NumberField label="Low at" isRequired />
              <p className="mt-1 text-xs text-muted-foreground touch:text-sm">
                Flagged as low stock when the available (active, unexpired)
                stock is at or below this.
              </p>
            </div>
          )}
        </form.AppField>
        <form.AppField name="remarks">
          {(field) => <field.TextareaField label="Remarks" rows={2} />}
        </form.AppField>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? "Saving..." : "Save"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
