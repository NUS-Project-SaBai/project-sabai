import { useState } from "react";
import { useSelector } from "@tanstack/react-form";
import { z } from "zod";
import toast from "react-hot-toast";
import { useAppForm } from "@/components/form/app-form";
import Modal from "@/components/interactive/Modal";
import ModalToast from "@/components/interactive/ModalToast";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import {
  MedicationStockWithBrandAndActiveIngredient,
  StockStatus,
  StockStatusSchema,
} from "@/types/medication-stock";
import {
  stockTargets,
  stockTransitionError,
} from "@/lib/domain/medicationStock";
import { useFormMutation } from "@/hooks/useFormMutation";
import { StockSummary } from "./StockSummary";

// Only location, status and remarks are editable.
type EditFormFields = {
  id: number;
  location: string;
  stockStatus: StockStatus;
  remarks: string;
};

const stockEditFormSchema = z.object({
  id: z.number().int(),
  location: z.string().min(1, "Missing Location!"),
  stockStatus: StockStatusSchema,
  remarks: z.string(),
});

function sameValues(a: EditFormFields, b: EditFormFields) {
  return (
    a.location === b.location &&
    a.stockStatus === b.stockStatus &&
    a.remarks === b.remarks
  );
}

/**
 * Edits a stock row's location, status and remarks. `stock` is the live row,
 * so if an order reserves it while the dialog is open, saving is disabled
 * with the reason instead of failing on the server.
 */
export default function EditStockModal({
  stock,
  unit,
  onClose,
}: {
  stock: MedicationStockWithBrandAndActiveIngredient;
  unit?: string | null;
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const invalidate = () =>
    utils.medicationStockRouter.listWithBrandAndActiveIngredient.invalidate();

  // What the dialog opened with; "changed" means different from these,
  // so typing a change and then undoing it counts as unchanged.
  const [initialValues] = useState<EditFormFields>(() => ({
    id: stock.id,
    location: stock.location,
    stockStatus: stock.stockStatus,
    remarks: stock.remarks ?? "",
  }));

  const form = useAppForm({
    defaultValues: initialValues,
    validators: { onChange: stockEditFormSchema },
    onSubmit: ({ value }) => {
      updateMutation.mutate(value);
    },
  });

  const isChanged = useSelector(
    form.store,
    (state) => !sameValues(state.values, initialValues),
  );

  const updateMutation = useFormMutation<EditFormFields>(
    trpc.medicationStockRouter.update.useMutation,
    {
      successMessage: "Successfully updated!",
      errorMessage:
        "An error has occurred while updating the stock. Refresh and try again.",
      errorToast: { toasterId: "modal" },
      invalidate,
      onSuccess: onClose,
      // A CONFLICT means the row moved on (reserved or split by an order);
      // refresh it so the dialog shows where it went.
      onError: () => void invalidate(),
    },
  );

  const refused = stockTransitionError(stock, "edit");
  const statusOptions = stockTargets(initialValues.stockStatus, "edit").map(
    (status) => ({ label: status, value: status }),
  );

  return (
    <Modal title="Edit Stock" onClose={onClose}>
      <ModalToast />
      <StockSummary stock={stock} unit={unit} className="mb-4" />
      {refused ? (
        <p
          role="alert"
          className="mb-4 border border-warning-border bg-warning-subtle px-3 py-2 text-sm text-warning"
        >
          {refused}
        </p>
      ) : null}
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!isChanged) {
            toast.error("No fields changed!", { toasterId: "modal" });
            return;
          }
          void form.handleSubmit();
        }}
      >
        <form.AppField name="location">
          {(field) => <field.TextField label="Location" isRequired />}
        </form.AppField>
        <form.AppField name="stockStatus">
          {(field) => (
            <field.SelectField
              label="Status"
              dropdownOptions={statusOptions}
              isRequired
            />
          )}
        </form.AppField>
        <form.AppField name="remarks">
          {(field) => <field.TextareaField label="Remarks" rows={2} />}
        </form.AppField>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={updateMutation.isPending || refused !== null}
          >
            {updateMutation.isPending ? "Saving..." : "Save"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
