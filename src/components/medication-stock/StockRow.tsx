import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { useSelector } from "@tanstack/react-form";
import { z } from "zod";
import toast from "react-hot-toast";
import { useAppForm } from "@/components/form/app-form";
import TableRow from "@/components/TableRow";
import TableCell from "@/components/TableCell";
import EditableCell from "@/components/interactive/EditableCell";
import { Button } from "@/components/interactive/Button/Button";
import { trpc } from "@/utils/trpc";
import {
  MedicationStockWithBrandAndActiveIngredient,
  StockStatus,
  StockStatusSchema,
  stockStatusDropdown,
} from "@/types/medication-stock";
import { isStockLocked } from "@/lib/constants/medicationStock";
import { stockMedicineDisplay } from "@/lib/utils/medication-stock";
import { formatDate } from "@/lib/utils/date";
import { useFormMutation } from "@/hooks/useFormMutation";

// Only able to edit location, stockStatus and remarks.
// All other fields are locked from editing.
type EditFormFields = {
  id: number;
  location: string;
  stockStatus: StockStatus;
  remarks: string;
};

/**
 * The edit form only covers the writable columns. Location is required; the
 * status stays within a medication status.
 */
const stockEditFormSchema = z.object({
  id: z.number().int(),
  location: z.string().min(1, "Missing Location!"),
  stockStatus: StockStatusSchema,
  remarks: z.string(),
});

type StockRowProps = {
  item: MedicationStockWithBrandAndActiveIngredient;
  setSplittingStock: Dispatch<
    SetStateAction<MedicationStockWithBrandAndActiveIngredient | null>
  >;
};

export default function StockRow({ item, setSplittingStock }: StockRowProps) {
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const form = useAppForm({
    defaultValues: {
      id: item.id,
      location: item.location,
      stockStatus: item.stockStatus,
      remarks: item.remarks ?? "",
    },
    validators: { onChange: stockEditFormSchema },
    onSubmit: ({ value }) => {
      updateMutation.mutate(value);
    },
  });

  const isDirty = useSelector(form.store, (state) => state.isDirty);
  const display = stockMedicineDisplay(
    item.medicationActiveIngredientName,
    item.remarks,
  );
  // Same rule as stock allocation, which skips stock whose expiry has passed.
  // The time is read once on mount, as render must not read the clock.
  const now = useMemo(() => Date.now(), []);
  const isExpired = item.expiry.getTime() < now;

  const utils = trpc.useUtils();

  const updateMutation = useFormMutation<EditFormFields>(
    trpc.medicationStockRouter.update.useMutation,
    {
      successMessage: "Successfully updated!",
      errorMessage:
        "An error has occurred while updating the stock. Refresh and try again.",
      invalidate: () =>
        utils.medicationStockRouter.listWithBrandAndActiveIngredient.invalidate(),
      onSuccess: () => {
        form.reset();
        setIsEditing(false);
      },
    },
  );

  const handleSave = () => {
    if (!isDirty) {
      toast.error("No fields changed!");
      return;
    }

    void form.handleSubmit();
  };

  return (
    <TableRow className={item.isLowStock ? "bg-red-50 hover:!bg-red-100" : ""}>
      <TableCell>
        <span className="text-sm font-medium text-slate-900">
          {display.name}
        </span>
      </TableCell>
      <TableCell>
        <span className="text-sm font-medium text-slate-900">
          {item.medicationBrandName}
        </span>
      </TableCell>
      <TableCell>
        <span className="text-sm font-medium text-slate-900">
          <form.AppField name="location">
            {(field) => (
              <EditableCell
                field={field}
                isEditing={isEditing}
                type="text"
                value={item.location}
                label=""
              />
            )}
          </form.AppField>
        </span>
      </TableCell>
      <TableCell>
        <span className="text-sm font-medium text-slate-900">
          {item.quantity}
        </span>
      </TableCell>
      <TableCell>
        <span
          className={
            isExpired
              ? "font-bold text-red-700"
              : "text-sm font-medium text-slate-900"
          }
        >
          {formatDate(item.expiry)}
          {isExpired ? <span className="sr-only"> (expired)</span> : null}
        </span>
      </TableCell>
      <TableCell>
        <span className="text-sm font-medium text-slate-900">
          {isEditing ? (
            <form.AppField name="stockStatus">
              {(field) => (
                <field.SelectField
                  label=""
                  dropdownOptions={stockStatusDropdown}
                />
              )}
            </form.AppField>
          ) : (
            item.stockStatus
          )}
        </span>
      </TableCell>
      <TableCell className="!whitespace-normal max-w-xs break-words">
        <span className="text-sm font-medium text-slate-900">
          <form.AppField name="remarks">
            {(field) => (
              <EditableCell
                field={field}
                isEditing={isEditing}
                type="text"
                value={display.remarks}
                label=""
                multiline
              />
            )}
          </form.AppField>
        </span>
      </TableCell>
      <TableCell>
        {isStockLocked(item.stockStatus) ? (
          item.stockStatus === "reserved" ? (
            <span className="text-sm font-medium text-slate-900">
              Manage in Orders page
            </span>
          ) : null
        ) : (
          <span className="text-sm font-medium text-slate-900 flex flex-row gap-2">
            {isEditing ? (
              <Button
                onClick={handleSave}
                colour="emerald"
                title="Save"
                loading={updateMutation.isPending}
              />
            ) : (
              <Button
                onClick={() => setIsEditing(true)}
                colour="emerald"
                title="Edit"
              />
            )}
            {isEditing ? (
              <Button
                onClick={() => {
                  setIsEditing(false);
                  form.reset();
                }}
                colour="red"
                title="Cancel"
              />
            ) : (
              <Button
                onClick={() => setSplittingStock(item)}
                colour="indigo"
                title="Split"
              />
            )}
          </span>
        )}
      </TableCell>
    </TableRow>
  );
}
