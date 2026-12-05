import { useState } from "react";
import { useAppForm } from "@/components/form/app-form";
import Modal from "@/components/interactive/Modal";
import ModalToast from "@/components/interactive/ModalToast";
import { Button } from "@/components/interactive/Button/Button";
import { trpc } from "@/utils/trpc";
import { useFormMutation } from "@/hooks/useFormMutation";
import {
  BRAND_DEFAULT_VALUES,
  brandFormSchema,
  toBrandPayload,
  type AddFormFields,
} from "@/lib/validation/medicationBrands";
import IngredientDropdown from "./IngredientDropdown";

export default function AddBrandModal() {
  const [modalIsOpen, setModalIsOpen] = useState<boolean>(false);

  const form = useAppForm({
    defaultValues: {
      ...BRAND_DEFAULT_VALUES,
      // The ingredient must be picked explicitly, so it starts unanswered.
      activeIngredientId: undefined as unknown as number,
    },
    validators: { onChange: brandFormSchema },
    onSubmit: ({ value }) => {
      createMutation.mutate(toBrandPayload(brandFormSchema.parse(value)));
    },
  });

  const utils = trpc.useUtils();

  const {
    data: ingredients,
    isLoading,
    isError,
  } = trpc.medicationActiveIngredientsRouter.list.useQuery(undefined, {
    enabled: modalIsOpen,
  });

  const createMutation = useFormMutation<AddFormFields>(
    trpc.medicationBrandRouter.create.useMutation,
    {
      successMessage: "Successfully created!",
      errorMessage: "An error has occurred.",
      errorToast: { toasterId: "modal" },
      invalidate: () =>
        utils.medicationBrandRouter.listWithActiveIngredientName.invalidate(),
      onSuccess: () => {
        form.reset();
        setModalIsOpen(false);
      },
    },
  );

  return (
    <>
      {modalIsOpen && (
        <Modal title="Add New Brand" onClose={() => setModalIsOpen(false)}>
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

            <form.AppField name="activeIngredientId">
              {() => (
                <IngredientDropdown
                  ingredients={ingredients}
                  isLoading={isLoading}
                  isError={isError}
                  label="Active Ingredient"
                  isRequired={true}
                />
              )}
            </form.AppField>

            <form.AppField name="remarks">
              {(field) => <field.TextField label="Remarks" />}
            </form.AppField>

            <div className="mt-4 flex flex-row gap-2">
              <Button
                colour="emerald"
                type="submit"
                className="w-full"
                title={createMutation.isPending ? "Saving..." : "Save"}
                disabled={
                  createMutation.isPending ||
                  isLoading ||
                  isError ||
                  !ingredients?.length
                }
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
        title="Add Brand"
      />
    </>
  );
}
