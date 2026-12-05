import { trpc } from "@/utils/trpc";
import { useAppForm } from "@/components/form/app-form";
import Modal from "@/components/interactive/Modal";
import QueryStateView from "@/components/interactive/QueryStateView";
import {
  createStockFormSchema,
  CreateFormFields,
  CreateStockFormInput,
  stockStatusDropdown,
} from "@/types/medication-stock";
import { Button } from "@/components/interactive/Button/Button";
import ModalToast from "@/components/interactive/ModalToast";
import { useFormMutation } from "@/hooks/useFormMutation";

export default function CreateModal({
  setModalIsOpen,
}: {
  setModalIsOpen: React.Dispatch<React.SetStateAction<boolean>>;
}) {
  const utils = trpc.useUtils();

  // The controls start blank; the zod schema coerces and validates them.
  const defaultValues: CreateStockFormInput = {
    medicationBrandId: "",
    quantity: "",
    expiry: "",
    location: "",
    stockStatus: "" as CreateFormFields["stockStatus"],
    remarks: "",
  };

  const form = useAppForm({
    defaultValues,
    validators: { onChange: createStockFormSchema },
    onSubmit: ({ value }) => {
      createMutation.mutate(createStockFormSchema.parse(value));
    },
  });

  const {
    data: brandWithActiveIngredientData,
    isLoading: brandWithActiveIngredientIsLoading,
    isError: brandWithActiveIngredientIsError,
    refetch: refetchBrandsWithActiveIngredient,
  } = trpc.medicationBrandRouter.listWithActiveIngredientName.useQuery();

  const createMutation = useFormMutation<CreateFormFields>(
    trpc.medicationStockRouter.create.useMutation,
    {
      successMessage: "Successfully created!",
      errorMessage: "An error has occurred.",
      errorToast: { toasterId: "modal" },
      invalidate: () =>
        utils.medicationStockRouter.listWithBrandAndActiveIngredient.invalidate(),
      onSuccess: () => {
        form.reset();
        setModalIsOpen(false);
      },
    },
  );

  return (
    <Modal title="Add New Stock" onClose={() => setModalIsOpen(false)}>
      <ModalToast />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.AppField name="location">
          {(field) => (
            <field.TextField label="Location" className="mb-4" isRequired />
          )}
        </form.AppField>
        <form.AppField name="quantity">
          {(field) => (
            <field.NumberField label="Quantity" className="mb-4" isRequired />
          )}
        </form.AppField>
        <form.AppField name="expiry">
          {(field) => (
            <field.TextField
              label="Expiry Date"
              type="date"
              className="mb-4"
              isRequired
            />
          )}
        </form.AppField>

        <QueryStateView
          isLoading={brandWithActiveIngredientIsLoading}
          isError={brandWithActiveIngredientIsError}
          isEmpty={false}
          emptyMessage=""
          loadingMessage="Loading brands with active ingredients..."
          onRetry={refetchBrandsWithActiveIngredient}
        >
          <form.AppField name="medicationBrandId">
            {(field) => (
              <field.SelectField
                label="Brand + Active Ingredient"
                dropdownOptions={(brandWithActiveIngredientData ?? []).map(
                  (elem) => ({
                    value: elem.id.toString(),
                    label: `${elem.activeIngredientName} (${elem.name})`,
                  }),
                )}
                className="mb-4"
                isRequired
              />
            )}
          </form.AppField>
        </QueryStateView>

        <form.AppField name="stockStatus">
          {(field) => (
            <field.SelectField
              label="Status"
              dropdownOptions={stockStatusDropdown}
              className="mb-4"
              isRequired
            />
          )}
        </form.AppField>
        <form.AppField name="remarks">
          {(field) => <field.TextField label="Remarks" className="mb-8" />}
        </form.AppField>
        <div className="flex flex-row gap-2">
          <Button
            colour="emerald"
            disabled={createMutation.isPending}
            type="submit"
            title={createMutation.isPending ? "Saving..." : "Save"}
          />
          <Button
            title="Cancel"
            colour="white"
            onClick={() => {
              form.reset();
              setModalIsOpen(false);
            }}
          />
        </div>
      </form>
    </Modal>
  );
}
