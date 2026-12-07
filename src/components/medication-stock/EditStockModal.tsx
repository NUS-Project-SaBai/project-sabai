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
  stockStatusDropdown,
} from "@/types/medication-stock";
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

/** Edits a stock row's location, status and remarks. */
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

  const form = useAppForm({
    defaultValues: {
      id: stock.id,
      location: stock.location,
      stockStatus: stock.stockStatus,
      remarks: stock.remarks ?? "",
    } as EditFormFields,
    validators: { onChange: stockEditFormSchema },
    onSubmit: ({ value }) => {
      updateMutation.mutate(value);
    },
  });

  const isDirty = useSelector(form.store, (state) => state.isDirty);

  const updateMutation = useFormMutation<EditFormFields>(
    trpc.medicationStockRouter.update.useMutation,
    {
      successMessage: "Successfully updated!",
      errorMessage:
        "An error has occurred while updating the stock. Refresh and try again.",
      errorToast: { toasterId: "modal" },
      invalidate: () =>
        utils.medicationStockRouter.listWithBrandAndActiveIngredient.invalidate(),
      onSuccess: onClose,
    },
  );

  return (
    <Modal title="Edit Stock" onClose={onClose}>
      <ModalToast />
      <StockSummary stock={stock} unit={unit} className="mb-4" />
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!isDirty) {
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
              dropdownOptions={stockStatusDropdown}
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
          <Button type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? "Saving..." : "Save"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
