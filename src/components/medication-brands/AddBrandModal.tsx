import { useState } from "react";
import { FormProvider, useForm, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Modal from "@/components/interactive/Modal";
import ModalToast from "@/components/interactive/ModalToast";
import { RHFInput } from "@/components/interactive/RHF/RHFInput";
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

  const form = useForm<AddFormFields>({
    resolver: zodResolver(brandFormSchema),
    defaultValues: BRAND_DEFAULT_VALUES,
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

  const handleSubmit: SubmitHandler<AddFormFields> = (data) => {
    createMutation.mutate(toBrandPayload(data));
  };

  return (
    <>
      {modalIsOpen && (
        <Modal title="Add New Brand" onClose={() => setModalIsOpen(false)}>
          <ModalToast />
          <FormProvider {...form}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                form.handleSubmit(handleSubmit)(e);
              }}
            >
              <RHFInput name="name" label="Name" type="text" />

              <IngredientDropdown
                ingredients={ingredients}
                isLoading={isLoading}
                isError={isError}
                label="Active Ingredient"
                isRequired={true}
              />

              <RHFInput name="remarks" label="Remarks" type="text" />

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
        title="Add Brand"
      />
    </>
  );
}
