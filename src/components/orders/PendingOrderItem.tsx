import { useState } from "react";
import toast from "react-hot-toast";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/routers/_app";
import { trpc } from "@/utils/trpc";
import { Button } from "@/components/ui/button";
import {
  ExpiredBadge,
  isExpired,
} from "@/components/medication-stock/ExpiryStatus";
import { formatDate } from "@/lib/utils/date";
import RejectConfirmModal from "./RejectConfirmModal";

export type PendingVisit =
  inferRouterOutputs<AppRouter>["ordersRouter"]["listPending"][number];
export type PendingOrder = PendingVisit["orders"][number];

/** Approving dispenses the reserved stock; rejecting returns it to the shelf. */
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
    <li className="flex items-start justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
      <div className="min-w-0 space-y-0.5 whitespace-normal text-sm text-muted-foreground">
        <p className="font-medium text-foreground">
          {medication}
          {brands.length > 0 && ` (${brands.join(", ")})`}
        </p>
        {order.items.length > 0 ? (
          <ul>
            {order.items.map((item) => (
              <li key={item.stockId} className="tabular-nums">
                {item.quantity}
                {unit} · {item.location} · exp {formatDate(item.expiry)}
                {isExpired(item.expiry) && <ExpiredBadge />}
              </li>
            ))}
          </ul>
        ) : (
          <p>
            No stock reserved · {order.quantity}
            {unit}
          </p>
        )}
        <p className="text-foreground">{order.dosageInstructions}</p>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button
          size="small"
          aria-label={`Approve ${medication}`}
          disabled={resolve.isPending}
          onClick={() =>
            resolve.mutate({ orderId: order.id, status: "APPROVED" })
          }
        >
          Approve
        </Button>
        <Button
          size="small"
          variant="outline"
          aria-label={`Reject ${medication}`}
          disabled={resolve.isPending}
          onClick={() => setIsConfirmingReject(true)}
          className="text-destructive hover:text-destructive"
        >
          Reject
        </Button>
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
