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

  // Staged orders aren't reserved until the consult is saved.
  const remainingFor = (ingredient: { id: number; quantity: string | null }) =>
    Number(ingredient.quantity ?? 0) -
    stagedOrders
      .filter((order) => order.activeIngredientId === `${ingredient.id}`)
      .reduce((total, order) => total + order.quantity, 0);

  // `quantity` starts empty; its validator guarantees a number on submit.
  const defaultValues = {
    activeIngredientId: "",
    quantity: undefined,
    dosageInstructions: "",
    activeIngredientName: "",
  } as unknown as OrderFormValue;

  const requireMedicine = ({ value }: { value: string }) =>
    value ? undefined : "Missing Medicine!";

  // `isRequired` accepts whitespace, which the server rejects after trimming.
  const requireDosage = ({ value }: { value: string }) =>
    value.trim() !== "" ? undefined : "Missing Dosage Instructions!";

  const validateQuantity = ({ value }: { value: number | undefined }) => {
    if (
      value === undefined ||
      Number.isNaN(value) ||
      !Number.isInteger(value) ||
      value < 1
    ) {
      return POSITIVE_QUANTITY_MESSAGE;
    }
    const selected = data?.find(
      (ingredient) =>
        `${ingredient.id}` === form.state.values.activeIngredientId,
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

    // Soft check; the orders router enforces stock.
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
              onChange: requireMedicine,
              onSubmit: requireMedicine,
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
              onChange: validateQuantity,
              onSubmit: validateQuantity,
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
              onChange: requireDosage,
              onSubmit: requireDosage,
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
