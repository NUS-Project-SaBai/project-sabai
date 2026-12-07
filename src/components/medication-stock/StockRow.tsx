import { useState, type Dispatch, type SetStateAction } from "react";
import clsx from "clsx";
import { FormProvider, SubmitHandler, useForm } from "react-hook-form";
import toast from "react-hot-toast";
import TableRow from "@/components/TableRow";
import TableCell from "@/components/TableCell";
import EditableCell from "@/components/interactive/EditableCell";
import TruncatedText from "@/components/interactive/TruncatedText";
import { RHFDropdown } from "@/components/interactive/RHF/RHFDropdown";
import { Button } from "@/components/interactive/Button/Button";
import { trpc } from "@/utils/trpc";
import {
  MedicationStockWithBrandAndActiveIngredient,
  StockStatus,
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

type StockRowProps = {
  item: MedicationStockWithBrandAndActiveIngredient;
  setSplittingStock: Dispatch<
    SetStateAction<MedicationStockWithBrandAndActiveIngredient | null>
  >;
};

export default function StockRow({ item, setSplittingStock }: StockRowProps) {
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const form = useForm<EditFormFields>({
    values: {
      id: item.id,
      location: item.location,
      stockStatus: item.stockStatus,
      remarks: item.remarks ?? "",
    },
  });

  const { isDirty } = form.formState;
  const display = stockMedicineDisplay(
    item.medicationActiveIngredientName,
    item.remarks,
  );

  // Same rule as stock allocation, which skips stock whose expiry has passed.
  // The time is read once on mount, as render must not read the clock.
  const [now] = useState(Date.now);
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

  const handleSubmit: SubmitHandler<EditFormFields> = async (data) => {
    if (isDirty) {
      updateMutation.mutate(data);
    } else {
      toast.error("No fields changed!");
    }
  };

  return (
    <TableRow className={item.isLowStock ? "bg-red-50 hover:!bg-red-100" : ""}>
      <FormProvider {...form}>
        <TableCell>
          <span className="text-sm font-medium text-slate-900">
            <TruncatedText text={display.name} />
          </span>
        </TableCell>
        <TableCell>
          <span className="text-sm font-medium text-slate-900">
            <TruncatedText text={item.medicationBrandName} />
          </span>
        </TableCell>
        <TableCell>
          <span className="text-sm font-medium text-slate-900">
            <EditableCell
              isEditing={isEditing}
              name="location"
              type="text"
              value={form.getValues().location}
              label=""
              registerOptions={{
                required: true,
              }}
              truncate
            />
          </span>
        </TableCell>
        <TableCell>
          <span className="text-sm font-medium text-slate-900">
            <TruncatedText text={String(item.quantity)} />
          </span>
        </TableCell>
        {/* `relative` keeps the absolutely positioned sr-only text inside the
            cell; otherwise it is placed against the page and makes the
            document scroll past the bottom. */}
        <TableCell className="relative">
          <span
            className={clsx(
              "text-sm",
              isExpired
                ? "font-bold text-red-700"
                : "font-medium text-slate-900",
            )}
          >
            <TruncatedText text={formatDate(item.expiry)} />
            {isExpired && <span className="sr-only"> (expired)</span>}
          </span>
        </TableCell>
        <TableCell>
          <span className="text-sm font-medium text-slate-900">
            {isEditing ? (
              <RHFDropdown
                name="stockStatus"
                label=""
                dropdownOptions={stockStatusDropdown}
              />
            ) : (
              <TruncatedText text={form.getValues().stockStatus} />
            )}
          </span>
        </TableCell>
        <TableCell>
          <span className="text-sm font-medium text-slate-900">
            <EditableCell
              isEditing={isEditing}
              name="remarks"
              type="text"
              value={display.remarks}
              label=""
              multiline
              truncate
            />
          </span>
        </TableCell>
        {/* Small buttons and tight padding keep editable rows as short as
            the rest. */}
        <TableCell className="py-2!">
          {isStockLocked(item.stockStatus) ? (
            item.stockStatus === "reserved" ? (
              <span className="text-sm font-medium text-slate-900">
                <TruncatedText text="Manage in Orders page" />
              </span>
            ) : null
          ) : (
            <span className="text-sm font-medium text-slate-900 flex flex-row gap-2">
              {isEditing ? (
                <Button
                  onClick={() => {
                    form.handleSubmit(handleSubmit)();
                  }}
                  colour="emerald"
                  title="Save"
                  size="small"
                  // Disabled rather than `loading`: the spinner widens the
                  // button past the fixed Actions column.
                  disabled={updateMutation.isPending}
                />
              ) : (
                <Button
                  onClick={() => setIsEditing(true)}
                  colour="emerald"
                  title="Edit"
                  size="small"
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
                  size="small"
                />
              ) : (
                <Button
                  onClick={() => setSplittingStock(item)}
                  colour="indigo"
                  title="Split"
                  size="small"
                />
              )}
            </span>
          )}
        </TableCell>
      </FormProvider>
    </TableRow>
  );
}
