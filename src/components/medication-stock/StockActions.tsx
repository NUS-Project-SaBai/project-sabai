import Link from "next/link";
import { Pencil, Split } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { isStockLocked } from "@/lib/constants/medicationStock";
import { paths } from "@/utils/paths";

/**
 * A stock row's actions. Reserved stock belongs to a pending order, so it is
 * managed from Orders; dispensed stock has left the shelf and has none.
 */
export function StockActions({
  status,
  label,
  onEdit,
  onSplit,
  className,
}: {
  status: string;
  /** Names the row for assistive tech, e.g. "Panadol at Shelf 1". */
  label: string;
  onEdit: () => void;
  onSplit: () => void;
  className?: string;
}) {
  if (isStockLocked(status)) {
    return status === "reserved" ? (
      <Link
        href={paths.orders()}
        className="inline-flex items-center text-sm font-medium text-primary underline-offset-4 hover:underline touch:min-h-11"
      >
        Manage in Orders
      </Link>
    ) : null;
  }

  return (
    <div className={cn("flex gap-1.5", className)}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        title={`Edit ${label}`}
        onClick={onEdit}
      >
        <Pencil aria-hidden />
        Edit
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        title={`Split ${label}`}
        onClick={onSplit}
      >
        <Split aria-hidden />
        Split
      </Button>
    </div>
  );
}
