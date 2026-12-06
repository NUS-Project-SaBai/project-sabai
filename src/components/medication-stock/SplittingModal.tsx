import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { Plus, X } from "lucide-react";
import { cn } from "cn";
import Modal from "@/components/interactive/Modal";
import ModalToast from "@/components/interactive/ModalToast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MedicationStockWithBrandAndActiveIngredient,
  SplitPayload,
  SplitChild,
} from "@/types/medication-stock";
import { trpc } from "@/utils/trpc";
import { validateSplits } from "@/lib/utils/medication-stock";
import {
  isStockLocked,
  MAX_SPLITS,
  MIN_SPLITS,
  stockPageStatusValues,
} from "@/lib/constants/medicationStock";
import { useFormMutation } from "@/hooks/useFormMutation";
import { formatQuantity } from "./quantity";

// Every split copies the parent's id, so rows need their own key.
type SplitRow = SplitChild & { rowKey: number };

const headClass =
  "border-b border-band-border bg-band px-2 py-1 text-left text-xs font-semibold text-chrome";
const fieldClass = "h-8 px-2 text-sm";

/** Splits one stock row into 2 to 10 rows whose quantities add up to it. */
export default function SplittingModal({
  onClose,
  stock,
  unit,
}: {
  onClose: () => void;
  stock: MedicationStockWithBrandAndActiveIngredient;
  /** The active ingredient's unit, e.g. "tablets". */
  unit?: string | null;
}) {
  const [splits, setSplits] = useState<SplitRow[]>([]);
  const nextRowKey = useRef(0);

  function removeSplit(remove: number) {
    setSplits(splits.filter((_, index) => index !== remove));
  }

  const utils = trpc.useUtils();

  const splitMutation = useFormMutation<{
    parentId: number;
    splits: SplitPayload[];
  }>(trpc.medicationStockRouter.createSplits.useMutation, {
    successMessage: "Successfully split!",
    errorMessage: "An error occurred while splitting stock.",
    errorToast: { toasterId: "modal" },
    invalidate: () =>
      utils.medicationStockRouter.listWithBrandAndActiveIngredient.invalidate(),
    onSuccess: onClose,
  });

  function updateSplit(index: number, patch: Partial<SplitChild>) {
    setSplits(
      splits.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    );
  }

  const hasReachedMaxSplits = splits.length >= MAX_SPLITS;
  const allocated = splits.reduce((total, split) => total + split.quantity, 0);

  function handleSubmit() {
    const payload = splits.map((split) => ({
      location: split.location,
      stockStatus: split.stockStatus,
      quantity: split.quantity,
      remarks: split.remarks ?? undefined,
    }));

    const validationResults = validateSplits(payload, stock.quantity);

    if (validationResults.success) {
      splitMutation.mutate({ splits: payload, parentId: stock.id });
      return;
    }

    toast.error(validationResults.message, { toasterId: "modal" });
  }

  const parentRows: [string, React.ReactNode][] = [
    ["Location:", stock.location],
    ["Active Ingredient:", stock.medicationActiveIngredientName],
    ["Brand Name:", stock.medicationBrandName],
    ["Quantity:", formatQuantity(stock.quantity, unit)],
    [
      "Status:",
      <span key="status" className="capitalize">
        {stock.stockStatus}
      </span>,
    ],
    [
      "Remarks:",
      stock.remarks || <span className="text-muted-foreground">–</span>,
    ],
  ];

  return (
    <Modal title="Split Stock" onClose={onClose} maxWidthClassName="max-w-3xl">
      <ModalToast />
      <h3 className="mb-1 text-sm font-bold text-chrome">
        Parent stock details
      </h3>
      <table className="mb-4 w-full border border-border text-sm">
        <tbody>
          {parentRows.map(([label, value]) => (
            <tr key={label} className="border-b border-border last:border-0">
              <td className="w-40 bg-muted px-2 py-1 text-xs text-muted-foreground">
                {label}
              </td>
              <td className="px-2 py-1 font-medium tabular-nums">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="text-sm font-bold text-chrome">Child stock details</h3>
        <p className="text-xs text-muted-foreground tabular-nums touch:text-sm">
          {splits.length}/{MAX_SPLITS} splits added (min. {MIN_SPLITS} splits
          required!)
        </p>
      </div>
      {splits.length === 0 && (
        <p className="border border-dashed border-border px-3 py-4 text-center text-sm text-muted-foreground">
          Add a split to begin.
        </p>
      )}
      {splits.length > 0 && (
        <div className="overflow-x-auto border border-border">
          <table className="w-full min-w-[34rem] text-sm">
            <thead>
              <tr>
                <th className={cn(headClass, "w-8")}>#</th>
                <th className={headClass}>Location</th>
                <th className={cn(headClass, "w-32")}>Status</th>
                <th className={cn(headClass, "w-24 text-right")}>Qty</th>
                <th className={headClass}>Remarks</th>
                <th className={cn(headClass, "w-10")}>
                  <span className="sr-only">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {splits.map((split, index) => {
                const rowNumber = index + 1;
                return (
                  <tr
                    key={split.rowKey}
                    className="border-b border-border last:border-0"
                  >
                    <td className="px-2 py-1 text-muted-foreground tabular-nums">
                      {rowNumber}
                    </td>
                    <td className="px-1 py-1">
                      <Input
                        type="text"
                        aria-label={`Location of split ${rowNumber}`}
                        value={split.location || ""}
                        onChange={(e) =>
                          updateSplit(index, { location: e.target.value })
                        }
                        className={fieldClass}
                      />
                    </td>
                    <td className="px-1 py-1">
                      <select
                        aria-label={`Status of split ${rowNumber}`}
                        value={split.stockStatus!}
                        onChange={(e) => {
                          updateSplit(index, {
                            stockStatus: e.target
                              .value as SplitPayload["stockStatus"],
                          });
                        }}
                        className="h-8 w-full border border-input bg-card px-2 text-sm capitalize touch:min-h-11 touch:text-base"
                      >
                        {stockPageStatusValues.map((status) => (
                          <option key={status}>{status}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-1 py-1">
                      <Input
                        type="number"
                        aria-label={`Quantity of split ${rowNumber}`}
                        value={split.quantity}
                        min="1"
                        onChange={(e) => {
                          const quantity = Number.parseInt(e.target.value, 10);
                          // Keep an emptied input numeric; validation rejects 0.
                          updateSplit(index, {
                            quantity: Number.isNaN(quantity) ? 0 : quantity,
                          });
                        }}
                        className={cn(fieldClass, "text-right tabular-nums")}
                      />
                    </td>
                    <td className="px-1 py-1">
                      <Input
                        type="text"
                        aria-label={`Remarks of split ${rowNumber}`}
                        value={split.remarks || ""}
                        onChange={(e) => {
                          updateSplit(index, { remarks: e.target.value });
                        }}
                        className={fieldClass}
                      />
                    </td>
                    <td className="px-1 py-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove split ${rowNumber}`}
                        onClick={() => removeSplit(index)}
                        className="text-destructive hover:text-destructive"
                      >
                        <X aria-hidden />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-border bg-muted text-xs">
                <td colSpan={3} className="px-2 py-1 text-muted-foreground">
                  Total
                </td>
                <td
                  className={cn(
                    "px-2 py-1 text-right font-semibold tabular-nums",
                    allocated !== stock.quantity && "text-destructive",
                  )}
                >
                  {allocated} / {stock.quantity}
                </td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <div className="mt-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            const status = stock.stockStatus;
            if (isStockLocked(status)) {
              return;
            }
            const rowKey = nextRowKey.current++;
            setSplits((previous) => [
              ...previous,
              { ...stock, stockStatus: status, rowKey },
            ]);
          }}
          disabled={hasReachedMaxSplits}
        >
          <Plus aria-hidden />
          Add Split
        </Button>
        {hasReachedMaxSplits && (
          <p className="mt-1 text-sm text-destructive" role="status">
            Maximum of {MAX_SPLITS} splits reached!
          </p>
        )}
      </div>
      <div className="mt-4 flex flex-col-reverse gap-2 border-t border-border pt-3 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="button"
          onClick={handleSubmit}
          disabled={splitMutation.isPending}
        >
          Confirm
        </Button>
      </div>
    </Modal>
  );
}
