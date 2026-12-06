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
import { Button } from "@/components/ui/button";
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

  const brandsQuery =
    trpc.medicationBrandRouter.listWithActiveIngredientName.useQuery();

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
          isLoading={brandsQuery.isLoading}
          isError={brandsQuery.isError}
          isEmpty={false}
          emptyMessage=""
          loadingMessage="Loading brands with active ingredients..."
          onRetry={brandsQuery.refetch}
        >
          <form.AppField name="medicationBrandId">
            {(field) => (
              <field.SelectField
                label="Brand + Active Ingredient"
                dropdownOptions={(brandsQuery.data ?? []).map((brand) => ({
                  value: brand.id.toString(),
                  label: `${brand.activeIngredientName} (${brand.name})`,
                }))}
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
          {(field) => <field.TextField label="Remarks" className="mb-6" />}
        </form.AppField>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              form.reset();
              setModalIsOpen(false);
            }}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? "Saving..." : "Save"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
