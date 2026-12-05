import Modal from "@/components/interactive/Modal";
import { trpc } from "@/utils/trpc";
import { SubmitHandler } from "react-hook-form";
import QueryStateView from "@/components/interactive/QueryStateView";
import { RHFDropdown } from "@/components/interactive/RHF/RHFDropdown";
import { RHFInput } from "@/components/interactive/RHF/RHFInput";
import { useForm, FormProvider } from "react-hook-form";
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

  const form = useForm<OrderFormValue>({
    defaultValues: {
      activeIngredientId: "",
      quantity: undefined,
      dosageInstructions: "",
    },
  });

  const handleSubmit: SubmitHandler<OrderFormValue> = (values) => {
    const selected = data?.find(
      (ingredient) => `${ingredient.id}` === values.activeIngredientId,
    );
    if (!selected) return;

    const available = remainingFor(selected);

    // A soft check only; the orders router enforces stock on submit
    if (values.quantity > available) {
      form.setError("quantity", {
        message: `Only ${available} ${selected.unitOfMeasurement} available.`,
      });
      return;
    }

    onSave({
      activeIngredientId: values.activeIngredientId,
      activeIngredientName: selected.activeIngredientName,
      quantity: values.quantity,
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
        <FormProvider {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)}>
            <RHFDropdown
              name="activeIngredientId"
              label="Medicine"
              dropdownOptions={(data ?? []).map((ingredient) => ({
                value: `${ingredient.id}`,
                label: `${ingredient.activeIngredientName}, (${ingredient.unitOfMeasurement}) (Qty: ${remainingFor(ingredient)})`,
              }))}
              className="mb-4"
              isRequired
            />
            <RHFInput
              name="quantity"
              label="Quantity to Order"
              className="mb-4"
              type="number"
              isRequired
              registerOptions={{
                // This form has no resolver, so the quantity rule stays here.
                valueAsNumber: true,
                min: {
                  value: 1,
                  message: POSITIVE_QUANTITY_MESSAGE,
                },
              }}
            />
            <RHFInput
              name="dosageInstructions"
              label="Dosage Instructions"
              type="text"
              isRequired
              registerOptions={{
                // `required` accepts whitespace, which the server rejects after trimming
                validate: (value: string) =>
                  value.trim() !== "" || "Missing Dosage Instructions!",
              }}
              className="mb-4"
            />
            <Button colour="emerald" title="Save Order" type="submit" />
          </form>
        </FormProvider>
      </QueryStateView>
    </Modal>
  );
}
