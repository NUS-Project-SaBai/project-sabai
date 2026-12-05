import { useState } from "react";
import { useAppForm } from "@/components/form/app-form";
import Modal from "@/components/interactive/Modal";
import { Button } from "@/components/interactive/Button/Button";
import { trpc } from "@/utils/trpc";
import ModalToast from "@/components/interactive/ModalToast";
import { useFormMutation } from "@/hooks/useFormMutation";
import {
  INGREDIENT_DEFAULT_VALUES,
  ingredientFormSchema,
  toIngredientPayload,
  type IngredientFormValues,
} from "@/lib/validation/medicationActiveIngredients";

export default function AddIngredientModal() {
  const [modalIsOpen, setModalIsOpen] = useState<boolean>(false);

  const form = useAppForm({
    defaultValues: {
      ...INGREDIENT_DEFAULT_VALUES,
      // The threshold starts empty on purpose; typing a value stores a number.
      fallBelow: undefined as unknown as number,
    },
    validators: { onChange: ingredientFormSchema },
    onSubmit: ({ value }) => {
      createMutation.mutate(
        toIngredientPayload(ingredientFormSchema.parse(value)),
      );
    },
  });

  const utils = trpc.useUtils();

  const createMutation = useFormMutation<IngredientFormValues>(
    trpc.medicationActiveIngredientsRouter.create.useMutation,
    {
      successMessage: "Successfully created!",
      errorMessage: "An error has occurred.",
      errorToast: { toasterId: "modal" },
      invalidate: () =>
        utils.medicationActiveIngredientsRouter.list.invalidate(),
      onSuccess: () => {
        form.reset();
        setModalIsOpen(false);
      },
    },
  );

  return (
    <>
      {modalIsOpen && (
        <Modal
          title="Add New Active Ingredient"
          onClose={() => setModalIsOpen(false)}
        >
          <ModalToast />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void form.handleSubmit();
            }}
          >
            <form.AppField name="name">
              {(field) => <field.TextField label="Name" />}
            </form.AppField>
            <form.AppField name="unitOfMeasurement">
              {(field) => <field.TextField label="Unit of Measurement" />}
            </form.AppField>
            <form.AppField name="fallBelow">
              {(field) => <field.NumberField label="Fall below" />}
            </form.AppField>
            <form.AppField name="remarks">
              {(field) => <field.TextField label="Remarks" />}
            </form.AppField>
            <div className="flex flex-row gap-2">
              <Button
                colour="emerald"
                type="submit"
                className="w-full"
                title={createMutation.isPending ? "Saving..." : "Save"}
                disabled={createMutation.isPending}
              />
              <Button
                colour="white"
                title="Cancel"
                className="w-full"
                onClick={() => {
                  form.reset();
                  setModalIsOpen(false);
                }}
              />
            </div>
          </form>
        </Modal>
      )}

      <Button
        colour="indigo"
        onClick={() => setModalIsOpen(true)}
        title="Add Active Ingredient"
      />
    </>
  );
}
