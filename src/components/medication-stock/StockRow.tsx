import {
  useMemo,
  useState,
  type ComponentProps,
  type Dispatch,
  type SetStateAction,
} from "react";
import Link from "next/link";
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
import { paths } from "@/utils/paths";
import { Badge } from "@/components/ui/badge";
import {
  ExpiredBadge,
  isExpired,
} from "@/components/medication-stock/ExpiryStatus";
import { useFormMutation } from "@/hooks/useFormMutation";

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

type StockRowProps = {
  item: MedicationStockWithBrandAndActiveIngredient;
  setSplittingStock: Dispatch<
    SetStateAction<MedicationStockWithBrandAndActiveIngredient | null>
  >;
};

export default function StockRow({ item, setSplittingStock }: StockRowProps) {
  const [isEditing, setIsEditing] = useState(false);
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
  // Named pastExpiry so it does not shadow the imported isExpired() helper.
  const now = useMemo(() => Date.now(), []);
  const pastExpiry = item.expiry.getTime() < now;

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
    <TableRow>
      <TableCell>
        <span className="text-sm font-medium text-slate-900">
          {display.name}
        </span>
      </TableCell>
      <TableCell>{item.medicationBrandName}</TableCell>
      <TableCell>
        <span>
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
        {item.quantity}
        {item.isLowStock && (
          <Badge variant="warning" className="ml-2">
            Low
          </Badge>
        )}
      </TableCell>
      <TableCell>
        {formatDate(item.expiry)}
        {item.stockStatus !== "dispensed" && pastExpiry && (
          <ExpiredBadge />
        )}
      </TableCell>
      <TableCell>
        <span>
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
            <StockStatusBadge status={item.stockStatus} />
          )}
        </span>
      </TableCell>
      <TableCell className="!whitespace-normal max-w-xs break-words">
        <span>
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
            <Link
              href={paths.orders()}
              className="text-sm text-primary underline-offset-4 hover:underline"
            >
              Manage in Orders
            </Link>
          ) : null
        ) : (
          <span className="flex flex-row gap-2">
            {isEditing ? (
              <Button
                onClick={handleSave}
                colour="emerald"
                size="small"
                title="Save"
                loading={updateMutation.isPending}
              />
            ) : (
              <Button
                onClick={() => setIsEditing(true)}
                colour="emerald"
                size="small"
                title="Edit"
              />
            )}
            {isEditing ? (
              <Button
                onClick={() => {
                  setIsEditing(false);
                  form.reset();
                }}
                colour="white"
                size="small"
                title="Cancel"
              />
            ) : (
              <Button
                onClick={() => setSplittingStock(item)}
                colour="indigo"
                variant="outline"
                size="small"
                title="Split"
              />
            )}
          </span>
        )}
      </TableCell>
    </TableRow>
  );
}

type BadgeVariant = NonNullable<ComponentProps<typeof Badge>["variant"]>;

const STATUS_VARIANTS: Record<string, BadgeVariant> = {
  active: "success",
  reserved: "info",
};

function StockStatusBadge({ status }: { status: string }) {
  return (
    <Badge
      variant={STATUS_VARIANTS[status] ?? "secondary"}
      className="capitalize"
    >
      {status}
    </Badge>
  );
}
