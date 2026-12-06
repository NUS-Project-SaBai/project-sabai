import { useState } from "react";
import toast from "react-hot-toast";
import { Check, X } from "lucide-react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/routers/_app";
import { trpc } from "@/utils/trpc";
import { Button } from "@/components/ui/button";
import { ExpiredBadge } from "@/components/medication-stock/ExpiryStatus";
import { isExpired } from "@/lib/domain/medicationStock";
import { ORDER_RESOLUTIONS } from "@/lib/domain/order";
import { formatQuantity } from "@/components/medication-stock/quantity";
import { formatDate } from "@/lib/utils/date";
import RejectConfirmModal from "./RejectConfirmModal";

export type PendingVisit =
  inferRouterOutputs<AppRouter>["ordersRouter"]["listPending"][number];
export type PendingOrder = PendingVisit["orders"][number];

/** Cell classes: a table row from `sm` up, a stacked card below it. */
const cell = "px-3 py-1.5 align-top max-sm:block max-sm:px-0 max-sm:py-0";

/**
 * One pending order as a row of its visit's table: the medication, how much
 * (with the unit), the stock it is dispensed from, the instructions and its
 * actions. Dispensing marks the reserved stock dispensed; rejecting returns
 * it to the shelf (ORDER_RESOLUTIONS in src/lib/domain/order.ts).
 *
 * Dispensing expired reserved stock, or an order with no reserved stock, is
 * allowed; both are flagged on the row instead.
 */
export function PendingOrderItem({ order }: { order: PendingOrder }) {
  const [isConfirmingReject, setIsConfirmingReject] = useState(false);
  const utils = trpc.useUtils();
  const resolve = trpc.ordersRouter.resolve.useMutation({
    onSuccess: (_, { status }) => {
      // Only a successful resolve closes the Reject confirmation; on error it
      // stays open next to the message so the pharmacist can retry or cancel.
      setIsConfirmingReject(false);
      toast.success(`Order ${ORDER_RESOLUTIONS[status].done}`);
    },
    onError: (error) => toast.error(error.message),
    // Refresh on error too: a CONFLICT means the list is stale.
    onSettled: async () => {
      await Promise.all([
        utils.ordersRouter.listPending.invalidate(),
        utils.medicationStockRouter.listWithBrandAndActiveIngredient.invalidate(),
      ]);
    },
  });

  const medication = order.activeIngredientName ?? "Unknown medication";
  const unit = order.unitOfMeasurement;
  const quantity = formatQuantity(order.quantity, unit);

  return (
    <tr className="border-b border-border/70 last:border-0 even:bg-stripe max-sm:flex max-sm:flex-col max-sm:gap-1.5 max-sm:px-3 max-sm:py-2.5">
      <td className={`${cell} font-semibold whitespace-normal`}>
        <span className="flex items-baseline justify-between gap-3">
          {medication}
          {/* On phones the quantity sits beside the name. */}
          <span className="whitespace-nowrap tabular-nums sm:hidden">
            {quantity}
          </span>
        </span>
      </td>
      <td
        className={`${cell} text-right font-bold whitespace-nowrap tabular-nums max-sm:hidden`}
      >
        {quantity}
      </td>
      <td className={`${cell} whitespace-normal`}>
        {order.items.length > 0 ? (
          <ul aria-label="Dispense from" className="flex flex-col gap-1">
            {order.items.map((item) => (
              <li
                key={item.stockId}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 border-l-2 border-band-border pl-2 text-xs touch:text-[0.8125rem]"
              >
                <span className="min-w-0 break-words">
                  <span>
                    {`${item.brandName} · ${item.location} · exp ${formatDate(item.expiry)}`}
                  </span>
                  {isExpired(item.expiry) && (
                    <ExpiredBadge className="ml-1.5" />
                  )}
                </span>
                <span className="font-semibold whitespace-nowrap tabular-nums">
                  {formatQuantity(item.quantity, unit)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-warning touch:text-[0.8125rem]">
            No stock reserved
          </p>
        )}
      </td>
      <td className={`${cell} whitespace-normal`}>
        <span className="sr-only sm:hidden">Instructions: </span>
        {order.dosageInstructions}
      </td>
      <td className={`${cell} sm:text-right`}>
        <div className="flex gap-1.5 max-sm:grid max-sm:grid-cols-2 max-sm:pt-1 sm:justify-end">
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-label={`${ORDER_RESOLUTIONS.CANCELLED.action} ${medication}`}
            disabled={resolve.isPending}
            onClick={() => setIsConfirmingReject(true)}
            className="text-destructive hover:text-destructive"
          >
            <X aria-hidden />
            {ORDER_RESOLUTIONS.CANCELLED.action}
          </Button>
          <Button
            type="button"
            size="sm"
            aria-label={`${ORDER_RESOLUTIONS.APPROVED.action} ${medication}`}
            disabled={resolve.isPending}
            onClick={() =>
              resolve.mutate({ orderId: order.id, status: "APPROVED" })
            }
          >
            <Check aria-hidden />
            {ORDER_RESOLUTIONS.APPROVED.action}
          </Button>
        </div>
        {isConfirmingReject && (
          <RejectConfirmModal
            medication={medication}
            quantity={quantity}
            dosageInstructions={order.dosageInstructions}
            isRejecting={resolve.isPending}
            onCancel={() => setIsConfirmingReject(false)}
            onConfirm={() =>
              resolve.mutate({ orderId: order.id, status: "CANCELLED" })
            }
          />
        )}
      </td>
    </tr>
  );
}
