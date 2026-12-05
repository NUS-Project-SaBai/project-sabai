import Modal from "@/components/interactive/Modal";
import { trpc } from "@/utils/trpc";
import QueryStateView from "@/components/interactive/QueryStateView";
import { useAppForm } from "@/components/form/app-form";
import { OrderFormValue } from "@/types/consults";
import { POSITIVE_QUANTITY_MESSAGE } from "@/lib/validation/orders";
import { Button } from "@/components/interactive/Button/Button";

export default function OrderModal({
  setOrderModalIsOpen,
  onSave,
  stagedOrders,
  drugAllergy,
}: {
  setOrderModalIsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  onSave: (order: OrderFormValue) => void;
  stagedOrders: OrderFormValue[];
  drugAllergy: string;
}) {
  const { data, isLoading, isError, refetch } =
    trpc.medicationStockRouter.listGroupByActiveIngredient.useQuery();

  // Staged orders are only reserved once the consult is saved, so they are
  // subtracted here to keep the total ordered within the available stock.
  const remainingFor = (ingredient: { id: number; quantity: string | null }) =>
    Number(ingredient.quantity ?? 0) -
    stagedOrders
      .filter((order) => order.activeIngredientId === `${ingredient.id}`)
      .reduce((total, order) => total + order.quantity, 0);

  // The quantity starts empty; the field validator rejects an undefined or
  // non-positive value, and OrderFormValue is only reached once it passes.
  const defaultValues = {
    activeIngredientId: "",
    quantity: undefined,
    dosageInstructions: "",
    activeIngredientName: "",
  } as unknown as OrderFormValue;

  // The soft stock check runs both while editing and on submit, so a value
  // over the remaining stock blocks the order and the message clears when the
  // quantity changes.
  const validateQuantity = (
    value: number | undefined,
    activeIngredientId: string,
  ) => {
    if (
      value === undefined ||
      Number.isNaN(value) ||
      !Number.isInteger(value) ||
      value < 1
    ) {
      return POSITIVE_QUANTITY_MESSAGE;
    }
    const selected = data?.find(
      (ingredient) => `${ingredient.id}` === activeIngredientId,
    );
    if (!selected) return undefined;
    const available = remainingFor(selected);
    return value > available
      ? `Only ${available} ${selected.unitOfMeasurement} available.`
      : undefined;
  };

  const form = useAppForm({
    defaultValues,
    onSubmit: ({ value }) => handleSubmit(value),
  });

  const handleSubmit = (values: OrderFormValue) => {
    const selected = data?.find(
      (ingredient) => `${ingredient.id}` === values.activeIngredientId,
    );
    if (!selected) return;

    const quantity = values.quantity;
    if (quantity === undefined || Number.isNaN(quantity)) return;

    // A soft check only; the orders router enforces stock on submit
    if (quantity > remainingFor(selected)) return;

    onSave({
      activeIngredientId: values.activeIngredientId,
      activeIngredientName: selected.activeIngredientName,
      quantity,
      dosageInstructions: values.dosageInstructions.trim(),
    });
    setOrderModalIsOpen(false);
  };

  return (
    <Modal onClose={() => setOrderModalIsOpen(false)}>
      <h2 className="text-xl font-bold mb-4">Add Order</h2>
      <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
        <span className="font-semibold">Drug Allergies:</span>{" "}
        {drugAllergy.trim() || "Not recorded"}
      </div>
      <QueryStateView
        isLoading={isLoading}
        isError={isError}
        isEmpty={false}
        emptyMessage=""
        loadingMessage="Loading medicine..."
        onRetry={refetch}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            form.handleSubmit();
          }}
        >
          <form.AppField
            name="activeIngredientId"
            validators={{
              onChange: ({ value }) =>
                value ? undefined : "Missing Medicine!",
              onSubmit: ({ value }) =>
                value ? undefined : "Missing Medicine!",
            }}
          >
            {(field) => (
              <field.SelectField
                label="Medicine"
                dropdownOptions={(data ?? []).map((ingredient) => ({
                  value: `${ingredient.id}`,
                  label: `${ingredient.activeIngredientName}, (${ingredient.unitOfMeasurement}) (Qty: ${remainingFor(ingredient)})`,
                }))}
                className="mb-4"
                isRequired
              />
            )}
          </form.AppField>
          <form.AppField
            name="quantity"
            validators={{
              onChange: ({ value, fieldApi }) =>
                validateQuantity(
                  value,
                  fieldApi.form.state.values.activeIngredientId,
                ),
              onSubmit: ({ value, fieldApi }) =>
                validateQuantity(
                  value,
                  fieldApi.form.state.values.activeIngredientId,
                ),
            }}
          >
            {(field) => (
              <field.NumberField
                label="Quantity to Order"
                className="mb-4"
                isRequired
                min={1}
              />
            )}
          </form.AppField>
          <form.AppField
            name="dosageInstructions"
            validators={{
              // `required` accepts whitespace, which the server rejects after trimming
              onChange: ({ value }) =>
                value.trim() !== ""
                  ? undefined
                  : "Missing Dosage Instructions!",
              onSubmit: ({ value }) =>
                value.trim() !== ""
                  ? undefined
                  : "Missing Dosage Instructions!",
            }}
          >
            {(field) => (
              <field.TextField
                label="Dosage Instructions"
                type="text"
                isRequired
                className="mb-4"
              />
            )}
          </form.AppField>
          <Button colour="emerald" title="Save Order" type="submit" />
        </form>
      </QueryStateView>
    </Modal>
  );
}
