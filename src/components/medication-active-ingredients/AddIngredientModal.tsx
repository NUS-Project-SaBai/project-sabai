import { useState } from "react";
import { FormProvider, useForm, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Modal from "@/components/interactive/Modal";
import { RHFInput } from "@/components/interactive/RHF/RHFInput";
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

  const form = useForm<IngredientFormValues>({
    resolver: zodResolver(ingredientFormSchema),
    defaultValues: INGREDIENT_DEFAULT_VALUES,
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

  const handleSubmit: SubmitHandler<IngredientFormValues> = (data) => {
    createMutation.mutate(toIngredientPayload(data));
  };

  return (
    <>
      {modalIsOpen && (
        <Modal
          title="Add New Active Ingredient"
          onClose={() => setModalIsOpen(false)}
        >
          <ModalToast />
          <FormProvider {...form}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                form.handleSubmit(handleSubmit)(e);
              }}
            >
              <RHFInput name="name" label="Name" type="text" />
              <RHFInput
                name="unitOfMeasurement"
                label="Unit of Measurement"
                type="text"
              />
              <RHFInput
                name="fallBelow"
                label="Fall below"
                type="number"
                registerOptions={{ valueAsNumber: true }}
              />
              <RHFInput name="remarks" label="Remarks" type="text" />
              <div className="flex flex-row gap-2">
                <Button
                  colour="emerald"
                  type="submit"
                  className="w-full"
                  title={createMutation.isPending ? "Saving..." : "Save"}
                  disabled={createMutation.isPending}
                />
                <Button
                  colour="red"
                  title="Cancel"
                  className="w-full"
                  onClick={() => {
                    form.reset();
                    setModalIsOpen(false);
                  }}
                />
              </div>
            </form>
          </FormProvider>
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
