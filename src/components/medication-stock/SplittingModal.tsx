import Modal from "@/components/interactive/Modal";
import {
  MedicationStockWithBrandAndActiveIngredient,
  SplitPayload,
  SplitChild,
} from "@/types/medication-stock";
import { Button } from "@/components/interactive/Button/Button";
import { useRef, useState } from "react";
import { trpc } from "@/utils/trpc";
import toast from "react-hot-toast";
import { validateSplits } from "@/lib/utils/medication-stock";
import ModalToast from "@/components/interactive/ModalToast";
import {
  isStockLocked,
  MAX_SPLITS,
  MIN_SPLITS,
  stockPageStatusValues,
} from "@/lib/constants/medicationStock";
import { useFormMutation } from "@/hooks/useFormMutation";

// A stable key per editable row: the parent stock id is shared by every split,
// so it cannot identify a row on its own.
type SplitRow = SplitChild & { rowKey: number };

export default function SplittingModal({
  onClose,
  stock,
}: {
  onClose: () => void;
  stock: MedicationStockWithBrandAndActiveIngredient;
}) {
  const [splits, setSplits] = useState<SplitRow[]>([]);
  const nextRowKey = useRef(0);

  function removeSplit(remove: number) {
    setSplits(splits.filter((item, index) => index !== remove));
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
    const newSplits = splits.map((item, itemIndex) =>
      itemIndex === index
        ? {
            ...item,
            ...patch,
          }
        : item,
    );

    setSplits(newSplits);
  }

  const hasReachedMaxSplits = splits.length >= MAX_SPLITS;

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

  return (
    <Modal title="Split Stock" onClose={onClose}>
      <ModalToast />
      <h3 className="text-l font-bold mb-4">Parent stock details</h3>
      <table>
        <tbody>
          <tr>
            <td>Location:</td>
            <td>{stock.location}</td>
          </tr>
          <tr>
            <td>Active Ingredient:</td>
            <td>{stock.medicationActiveIngredientName}</td>
          </tr>
          <tr>
            <td>Brand Name:</td>
            <td>{stock.medicationBrandName}</td>
          </tr>
          <tr>
            <td>Quantity:</td>
            <td>{stock.quantity}</td>
          </tr>
          <tr>
            <td>Status:</td>
            <td>{stock.stockStatus}</td>
          </tr>
          <tr>
            <td>Remarks:</td>
            <td>
              {stock.remarks ? (
                stock.remarks
              ) : (
                <span className="text-sm text-gray-500">No remarks added</span>
              )}
            </td>
          </tr>
        </tbody>
      </table>
      <h3 className="text-l font-bold mb-4 mt-4">Child stock details</h3>
      <p className="mb-4 text-sm text-gray-600">
        {splits.length}/{MAX_SPLITS} splits added (min. {MIN_SPLITS} splits
        required!)
      </p>
      {splits.length === 0 && "Add a split to begin."}
      {splits.length > 0 && (
        <table>
          <thead className="text-center">
            <tr>
              <th>#</th>
              <th>Location</th>
              <th>Status</th>
              <th>Qty</th>
              <th>Remarks</th>
              <th className="pl-2">-</th>
            </tr>
          </thead>
          <tbody>
            {splits.map((split, index) => (
              <tr key={split.rowKey}>
                <td>{index + 1}</td>
                <td>
                  <input
                    type="text"
                    value={split.location ? split.location : ""}
                    onChange={(e) =>
                      updateSplit(index, { location: e.target.value })
                    }
                    className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-right field-focus"
                  ></input>
                </td>
                <td>
                  <select
                    value={split.stockStatus!}
                    onChange={(e) => {
                      updateSplit(index, {
                        stockStatus: e.target
                          .value as SplitPayload["stockStatus"],
                      });
                    }}
                    className="w-full rounded border border-gray-300 bg-white px-3 py-2 field-focus"
                  >
                    {stockPageStatusValues.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <input
                    type="number"
                    value={split.quantity}
                    min="1"
                    onChange={(e) => {
                      const quantity = Number.parseInt(e.target.value, 10);
                      // An empty input parses to NaN; keep the state numeric
                      // and let validation reject the incomplete row.
                      updateSplit(index, {
                        quantity: Number.isNaN(quantity) ? 0 : quantity,
                      });
                    }}
                    className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-right field-focus"
                  />
                </td>
                <td>
                  <input
                    type="text"
                    value={split.remarks ? split.remarks : ""}
                    onChange={(e) => {
                      updateSplit(index, { remarks: e.target.value });
                    }}
                    className="w-full rounded border border-gray-300 bg-white px-3 py-2 field-focus"
                  />
                </td>
                <td className="pl-2">
                  <button onClick={() => removeSplit(index)}>-</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="my-4">
        <Button
          title="Add Split"
          colour="indigo"
          onClick={() => {
            const status = stock.stockStatus;
            if (isStockLocked(status)) {
              return;
            }
            const rowKey = nextRowKey.current;
            nextRowKey.current += 1;
            setSplits((previous) => [
              ...previous,
              { ...stock, stockStatus: status, rowKey },
            ]);
          }}
          disabled={hasReachedMaxSplits}
        />
        {hasReachedMaxSplits && (
          <p className="mt-1 text-sm text-red-600" role="status">
            Maximum of {MAX_SPLITS} splits reached!
          </p>
        )}
      </div>
      <Button
        title="Confirm"
        colour="emerald"
        onClick={handleSubmit}
        disabled={splitMutation.isPending}
      />
    </Modal>
  );
}
