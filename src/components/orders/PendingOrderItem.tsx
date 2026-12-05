import { useState } from "react";
import clsx from "clsx";
import toast from "react-hot-toast";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/routers/_app";
import { trpc } from "@/utils/trpc";
import { getButtonTwClassName } from "@/components/interactive/Button/buttonStyles";
import { formatDate } from "@/lib/utils/date";
import RejectConfirmModal from "./RejectConfirmModal";

export type PendingVisit =
  inferRouterOutputs<AppRouter>["ordersRouter"]["listPending"][number];
export type PendingOrder = PendingVisit["orders"][number];

/** e.g. "31/12/2027". */
function formatExpiry(expiry: Date) {
  return formatDate(expiry);
}

/**
 * One pending prescription with buttons to approve (dispense its reserved
 * stock) or cancel it (return its reserved stock to the shelf). Rejecting
 * asks for confirmation first.
 */
export function PendingOrderItem({ order }: { order: PendingOrder }) {
  const [isConfirmingReject, setIsConfirmingReject] = useState(false);
  const utils = trpc.useUtils();
  const resolve = trpc.ordersRouter.resolve.useMutation({
    onSuccess: (_, { status }) => {
      toast.success(
        status === "APPROVED" ? "Order approved" : "Order rejected",
      );
    },
    onError: (error) => toast.error(error.message),
    // Refresh on error too: a CONFLICT means the list is stale.
    onSettled: async () => {
      setIsConfirmingReject(false);
      await Promise.all([
        utils.ordersRouter.listPending.invalidate(),
        utils.medicationStockRouter.listWithBrandAndActiveIngredient.invalidate(),
      ]);
    },
  });

  const medication = order.activeIngredientName ?? "Unknown medication";
  // An order can draw on several brands of the same active ingredient.
  const brands = [...new Set(order.items.map((item) => item.brandName))];
  const unit = order.unitOfMeasurement ? ` ${order.unitOfMeasurement}` : "";

  return (
    <li className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 space-y-1 whitespace-normal text-sm text-slate-700">
        <p className="font-semibold text-slate-900">
          {medication}
          {brands.length > 0 && ` (${brands.join(", ")})`}
        </p>
        {order.items.length > 0 ? (
          <ul className="space-y-0.5">
            {order.items.map((item) => (
              <li key={item.stockId}>
                <p>Expiry: {formatExpiry(item.expiry)}</p>
                <p>Location: {item.location}</p>
                <p>
                  Quantity: {item.quantity}
                  {unit}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-slate-500">
            No stock reserved - {order.quantity}
            {unit}
          </p>
        )}
        <p>
          <span className="font-semibold text-slate-900">
            Dosage instruction:
          </span>{" "}
          {order.dosageInstructions}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        <button
          type="button"
          aria-label={`Approve ${medication}`}
          title="Approve"
          disabled={resolve.isPending}
          onClick={() =>
            resolve.mutate({ orderId: order.id, status: "APPROVED" })
          }
          className={clsx(
            getButtonTwClassName("emerald", "filled"),
            "p-3 disabled:cursor-wait",
          )}
        >
          Approve
        </button>
        <button
          type="button"
          aria-label={`Reject ${medication}`}
          title="Reject"
          disabled={resolve.isPending}
          onClick={() => setIsConfirmingReject(true)}
          className={clsx(
            getButtonTwClassName("red", "filled"),
            "p-3 disabled:cursor-wait",
          )}
        >
          Reject
        </button>
      </div>
      {isConfirmingReject && (
        <RejectConfirmModal
          medication={medication}
          quantity={`${order.quantity}${unit}`}
          dosageInstructions={order.dosageInstructions}
          isRejecting={resolve.isPending}
          onCancel={() => setIsConfirmingReject(false)}
          onConfirm={() =>
            resolve.mutate({ orderId: order.id, status: "CANCELLED" })
          }
        />
      )}
    </li>
  );
}
