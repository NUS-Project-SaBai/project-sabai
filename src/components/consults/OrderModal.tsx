import { useState } from "react";
import Modal from "@/components/interactive/Modal";
import { trpc } from "@/utils/trpc";
import QueryStateView from "@/components/interactive/QueryStateView";
import { useSelector } from "@tanstack/react-form";
import { Plus } from "lucide-react";
import { KeyboardForm, useAppForm } from "@/components/form/app-form";
import { Button } from "@/components/ui/button";
import { AllergyFlag } from "@/components/patient/AllergyFlag";
import { OrderFormValue } from "@/types/consults";
import { POSITIVE_QUANTITY_MESSAGE } from "@/lib/validation/orders";

/**
 * Stages one medication order on the consult form. Nothing is reserved until
 * the consult is saved; the stock shown already counts staged orders.
 */
export default function OrderModal({
  onClose,
  onSave,
  stagedOrders,
  drugAllergy,
}: {
  onClose: () => void;
  /** The order passed every check; the modal closes after this. */
  onSave: (order: OrderFormValue) => void;
  stagedOrders: OrderFormValue[];
  drugAllergy: string;
}) {
  const query =
    trpc.medicationStockRouter.listGroupByActiveIngredient.useQuery();
  const { data } = query;
  /** Why the last Save Order was refused, when no field shows it. */
  const [submitError, setSubmitError] = useState<string | null>(null);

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

  // The field validators normally catch these first; the stock list can
  // change underneath them (a refetch), so say why instead of doing nothing.
  const handleSubmit = (values: OrderFormValue) => {
    const selected = data?.find(
      (ingredient) => `${ingredient.id}` === values.activeIngredientId,
    );
    if (!selected) {
      setSubmitError(
        "That medicine is no longer in the stock list. Choose it again.",
      );
      return;
    }

    const quantity = values.quantity;
    if (quantity === undefined || Number.isNaN(quantity)) {
      setSubmitError(POSITIVE_QUANTITY_MESSAGE);
      return;
    }

    // Soft check; the orders router enforces stock.
    const available = remainingFor(selected);
    if (quantity > available) {
      setSubmitError(
        `Only ${available} ${selected.unitOfMeasurement} available.`,
      );
      return;
    }

    setSubmitError(null);
    onSave({
      activeIngredientId: values.activeIngredientId,
      activeIngredientName: selected.activeIngredientName,
      quantity,
      dosageInstructions: values.dosageInstructions.trim(),
    });
    onClose();
  };

  const selectedId = useSelector(
    form.store,
    (state) => state.values.activeIngredientId,
  );
  const selected = data?.find(
    (ingredient) => `${ingredient.id}` === selectedId,
  );

  return (
    <Modal title="Add Order" onClose={onClose}>
      <div className="mb-3">
        <AllergyFlag allergy={drugAllergy} variant="full" />
      </div>
      <QueryStateView
        query={query}
        emptyMessage="No medicines in stock."
        loadingMessage="Loading medicine..."
        errorMessage="The stock list could not be loaded. Check the connection and try again."
        onRetry={() => void query.refetch()}
      >
        {() => (
          <KeyboardForm
            onSubmit={form.handleSubmit}
            enterMovesToNext={false}
            aria-label="Add order"
            className="flex flex-col gap-3"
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
                  searchPlaceholder="Search medicines…"
                  dropdownOptions={(data ?? []).map((ingredient) => ({
                    value: `${ingredient.id}`,
                    label: `${ingredient.activeIngredientName}, (${ingredient.unitOfMeasurement}) (Qty: ${remainingFor(ingredient)})`,
                  }))}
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
                  isRequired
                  min={1}
                  step={1}
                  unit={selected?.unitOfMeasurement ?? undefined}
                  hint={
                    selected
                      ? `Up to ${remainingFor(selected)} ${selected.unitOfMeasurement}`
                      : undefined
                  }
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
                  placeholder="e.g. 1 tablet twice daily after meals"
                />
              )}
            </form.AppField>
            {submitError ? (
              <p
                role="alert"
                className="text-sm font-semibold text-destructive"
              >
                {submitError}
              </p>
            ) : null}
            <div className="flex justify-end">
              <Button type="submit" className="font-semibold max-sm:w-full">
                <Plus aria-hidden="true" />
                Save Order
              </Button>
            </div>
          </KeyboardForm>
        )}
      </QueryStateView>
    </Modal>
  );
}
