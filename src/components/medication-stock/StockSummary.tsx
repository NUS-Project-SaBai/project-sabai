import { cn } from "cn";
import type { MedicationStockWithBrandAndActiveIngredient } from "@/types/medication-stock";
import { isLiveStock } from "@/lib/domain/medicationStock";
import { ExpiryDate } from "./ExpiryStatus";
import { formatQuantity } from "./quantity";
import { StockStatusBadge } from "./StockStatusBadge";

/** The stock row a dialog is about: what it is, how much, and its expiry. */
export function StockSummary({
  stock,
  unit,
  className,
}: {
  stock: MedicationStockWithBrandAndActiveIngredient;
  unit?: string | null;
  className?: string;
}) {
  return (
    <section
      aria-label="Stock"
      className={cn("border border-border text-sm", className)}
    >
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-b border-band-border bg-band px-3 py-1.5">
        <p className="font-bold text-chrome">
          {stock.medicationActiveIngredientName}
        </p>
        <p className="text-xs text-muted-foreground touch:text-sm">
          {stock.medicationBrandName}
        </p>
      </div>
      <dl className="grid grid-cols-3 divide-x divide-border">
        <div className="px-2 py-1.5">
          <dt className="text-xs text-muted-foreground">Quantity</dt>
          <dd className="font-semibold tabular-nums">
            {formatQuantity(stock.quantity, unit)}
          </dd>
        </div>
        <div className="px-2 py-1.5">
          <dt className="text-xs text-muted-foreground">Expiry</dt>
          <dd>
            <ExpiryDate
              expiry={stock.expiry}
              flagged={isLiveStock(stock.stockStatus)}
            />
          </dd>
        </div>
        <div className="px-2 py-1.5">
          <dt className="text-xs text-muted-foreground">Status</dt>
          <dd>
            <StockStatusBadge status={stock.stockStatus} />
          </dd>
        </div>
      </dl>
    </section>
  );
}
