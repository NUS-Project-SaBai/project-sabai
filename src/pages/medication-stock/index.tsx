import { useMemo, useState } from "react";
import { useMachine } from "@/lib/machines/machine";
import { openRowId, rowDialogMachine } from "@/lib/machines/rowDialog";
import {
  isLiveStock,
  STOCK_SPLIT_AWAY_MESSAGE,
} from "@/lib/domain/medicationStock";
import { createColumnHelper } from "@tanstack/react-table";
import { Plus, Search, TriangleAlert, X } from "lucide-react";
import { cn } from "cn";
import DataTable from "@/components/data-table/DataTable";
import QueryStateView from "@/components/interactive/QueryStateView";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import CreateModal from "@/components/medication-stock/CreateModal";
import EditStockModal from "@/components/medication-stock/EditStockModal";
import SplittingModal from "@/components/medication-stock/SplittingModal";
import { StockActions } from "@/components/medication-stock/StockActions";
import { RowGoneDialog } from "@/components/medication-stock/RowGoneDialog";
import { StockArea } from "@/components/medication-stock/StockArea";
import { StockStatusBadge } from "@/components/medication-stock/StockStatusBadge";
import {
  ExpiryDate,
  expiryFlag,
  type ExpiryFlag,
} from "@/components/medication-stock/ExpiryStatus";
import { formatQuantity } from "@/components/medication-stock/quantity";
import { MAX_STOCK_PAGE_SIZE } from "@/lib/constants/medicationStock";
import { stockMedicineDisplay } from "@/lib/utils/medication-stock";
import { trpc } from "@/utils/trpc";
import type { MedicationStockWithBrandAndActiveIngredient } from "@/types/medication-stock";

type StockItem = MedicationStockWithBrandAndActiveIngredient;
/** A stock row with what the list derives from it. */
type StockView = StockItem & {
  unit: string | null;
  flag: ExpiryFlag;
};

type Filter = "all" | "low" | "soon" | "expired";

const EMPTY_MESSAGE = "No stock found. Seed the database or add a new record.";

const columnHelper = createColumnHelper<StockView>();

const dialogMachine = rowDialogMachine<"edit" | "split">();

function LowBadge() {
  return (
    <Badge variant="warning">
      <TriangleAlert aria-hidden />
      Low
    </Badge>
  );
}

function rowLabel(item: StockItem) {
  return `${item.medicationBrandName} at ${item.location}`;
}

function matches(item: StockView, query: string) {
  if (!query) return true;
  return [
    item.medicationActiveIngredientName,
    item.medicationBrandName,
    item.location,
    item.remarks ?? "",
    item.stockStatus,
  ].some((value) => value.toLowerCase().includes(query));
}

function passesFilter(item: StockView, filter: Filter) {
  switch (filter) {
    case "low":
      return item.isLowStock;
    case "soon":
    case "expired":
      // Only live stock raises expiry alerts: discarded, donated and
      // dispensed stock has left the shelf.
      return isLiveStock(item.stockStatus) && item.flag === filter;
    default:
      return true;
  }
}

/** Every stock row, by active ingredient and earliest expiry. */
function MedicationStockBasePage() {
  const {
    data: stockPage,
    isLoading,
    isError,
    isPlaceholderData,
    refetch,
  } = trpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery({
    page: 1,
    pageSize: MAX_STOCK_PAGE_SIZE,
  });
  const stock = stockPage?.items;
  // Stock rows carry the brand, whose ingredient has the unit.
  const { data: brands } =
    trpc.medicationBrandRouter.listWithActiveIngredientName.useQuery();

  const [dialog, send] = useMachine(dialogMachine);
  const close = () => send({ type: "close" });
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  // Expiry is judged against when the page opened, read once so rendering
  // stays pure.
  const [now] = useState(() => new Date());
  const rows = useMemo<StockView[]>(() => {
    const unitByBrand = new Map(
      (brands ?? []).map((brand) => [brand.id, brand.unitOfMeasurement]),
    );
    return (stock ?? [])
      .map((item) => ({
        ...item,
        unit: unitByBrand.get(item.medicationBrandId) ?? null,
        flag: expiryFlag(item.expiry, now),
      }))
      .sort(
        (a, b) =>
          a.medicationActiveIngredientName.localeCompare(
            b.medicationActiveIngredientName,
          ) ||
          new Date(a.expiry).getTime() - new Date(b.expiry).getTime() ||
          a.id - b.id,
      );
  }, [stock, brands, now]);

  // Dialogs read the live row, so a refetch is never shown stale; a row that
  // left the list (split away by an order) shows RowGoneDialog instead.
  const editId = openRowId(dialog, "edit");
  const splitId = openRowId(dialog, "split");
  const editing = rows.find((item) => item.id === editId);
  const splitting = rows.find((item) => item.id === splitId);

  const query = search.trim().toLowerCase();
  const shown = rows.filter(
    (item) => matches(item, query) && passesFilter(item, filter),
  );
  const hasFilters = query !== "" || filter !== "all";

  const counts = {
    low: rows.filter((item) => passesFilter(item, "low")).length,
    soon: rows.filter((item) => passesFilter(item, "soon")).length,
    expired: rows.filter((item) => passesFilter(item, "expired")).length,
  };
  const filters: { key: Filter; label: string; count?: number }[] = [
    { key: "all", label: "All" },
    { key: "low", label: "Low stock", count: counts.low },
    { key: "soon", label: "Expiring soon", count: counts.soon },
    { key: "expired", label: "Expired", count: counts.expired },
  ];

  function clearFilters() {
    setSearch("");
    setFilter("all");
  }

  const actionsFor = (item: StockView, className?: string) => (
    <StockActions
      status={item.stockStatus}
      label={rowLabel(item)}
      onEdit={() => send({ type: "open", mode: "edit", id: item.id })}
      onSplit={() => send({ type: "open", mode: "split", id: item.id })}
      className={className}
    />
  );

  const columns = [
    columnHelper.accessor("medicationActiveIngredientName", {
      id: "activeIngredient",
      header: "Active Ingredient",
      cell: ({ row }) => {
        const display = stockMedicineDisplay(
          row.original.medicationActiveIngredientName,
          row.original.remarks,
        );
        return (
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-semibold text-foreground">{display.name}</span>
            {row.original.isLowStock ? <LowBadge /> : null}
          </span>
        );
      },
    }),
    columnHelper.accessor("medicationBrandName", {
      id: "brand",
      header: "Brand",
    }),
    columnHelper.accessor("location", {
      header: "Location",
    }),
    columnHelper.accessor("quantity", {
      header: "Quantity",
      cell: ({ row }) => (
        <span className="font-semibold whitespace-nowrap tabular-nums">
          {formatQuantity(row.original.quantity, row.original.unit)}
        </span>
      ),
    }),
    columnHelper.accessor((item) => new Date(item.expiry).getTime(), {
      id: "expiry",
      header: "Expiry",
      cell: ({ row }) => (
        <ExpiryDate
          expiry={row.original.expiry}
          flagged={isLiveStock(row.original.stockStatus)}
        />
      ),
    }),
    columnHelper.accessor("stockStatus", {
      header: "Status",
      cell: ({ getValue }) => <StockStatusBadge status={getValue()} />,
    }),
    columnHelper.accessor((item) => item.remarks ?? "", {
      id: "remarks",
      header: "Remarks",
      enableSorting: false,
      meta: { className: "max-lg:hidden" },
      cell: ({ row }) => {
        const { remarks } = stockMedicineDisplay(
          row.original.medicationActiveIngredientName,
          row.original.remarks,
        );
        return (
          <span className="line-clamp-2 max-w-56 text-xs whitespace-normal">
            {remarks}
          </span>
        );
      },
    }),
    columnHelper.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableSorting: false,
      cell: ({ row }) => actionsFor(row.original, "justify-end"),
    }),
  ];

  const toolbar = (
    <>
      <div className="relative sm:w-72">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && search) {
              event.stopPropagation();
              setSearch("");
            }
          }}
          placeholder="Ingredient, brand, location or remarks"
          aria-label="Search stock"
          className="pr-8 pl-8"
        />
        {search ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setSearch("")}
            className="absolute top-1/2 right-1.5 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
          >
            <X aria-hidden className="size-3.5" />
          </button>
        ) : null}
      </div>
      <div
        role="group"
        aria-label="Show"
        className="flex border border-band-border bg-card max-sm:w-full"
      >
        {filters.map((item) => {
          const isOn = filter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={isOn}
              onClick={() => setFilter(item.key)}
              className={cn(
                "flex h-8 items-center justify-center gap-1.5 border-r border-band-border px-2.5 text-xs font-semibold whitespace-nowrap last:border-r-0 max-sm:flex-1 max-sm:px-1 touch:h-11 touch:text-[0.8125rem]",
                isOn ? "bg-chrome text-white" : "text-chrome hover:bg-accent",
              )}
            >
              {item.label}
              {item.count !== undefined ? (
                <span
                  className={cn(
                    "tabular-nums",
                    isOn
                      ? "text-white/80"
                      : item.count > 0
                        ? item.key === "soon"
                          ? "text-warning"
                          : "text-destructive"
                        : "text-muted-foreground",
                  )}
                >
                  {item.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      {hasFilters ? (
        <Button variant="ghost" size="sm" onClick={clearFilters}>
          Reset
        </Button>
      ) : null}
      {stock ? (
        <p
          aria-live="polite"
          className="text-xs text-muted-foreground tabular-nums sm:ml-auto touch:text-sm"
        >
          {hasFilters
            ? `${shown.length} of ${rows.length} rows`
            : `${rows.length} ${rows.length === 1 ? "row" : "rows"}`}
        </p>
      ) : null}
    </>
  );

  return (
    <StockArea
      tab="stock"
      actions={
        <Button onClick={() => send({ type: "create" })}>
          <Plus aria-hidden />
          Add Stock
        </Button>
      }
      toolbar={stock && stock.length > 0 ? toolbar : undefined}
    >
      {dialog.kind === "create" && <CreateModal onClose={close} />}
      {editId !== null &&
        (editing ? (
          <EditStockModal stock={editing} unit={editing.unit} onClose={close} />
        ) : (
          <RowGoneDialog
            title="Edit Stock"
            message={STOCK_SPLIT_AWAY_MESSAGE}
            onClose={close}
          />
        ))}
      {splitId !== null &&
        (splitting ? (
          <SplittingModal
            stock={splitting}
            unit={splitting.unit}
            onClose={close}
          />
        ) : (
          <RowGoneDialog
            title="Split Stock"
            message={STOCK_SPLIT_AWAY_MESSAGE}
            onClose={close}
          />
        ))}
      <QueryStateView
        isLoading={isLoading}
        isError={isError}
        isEmpty={!stock || stock.length === 0}
        loadingMessage="Loading stock..."
        emptyMessage={EMPTY_MESSAGE}
        onRetry={refetch}
      >
        {hasFilters && shown.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-3 py-10 text-center">
            <p className="text-sm text-muted-foreground">
              No stock matches these filters.
            </p>
            <Button variant="outline" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={shown}
            getRowId={(item) => String(item.id)}
            emptyMessage={EMPTY_MESSAGE}
            rowClassName={(item) =>
              isLiveStock(item.stockStatus)
                ? undefined
                : "text-muted-foreground"
            }
            mobileListLabel="Stock"
            mobileCard={(item) => {
              const display = stockMedicineDisplay(
                item.medicationActiveIngredientName,
                item.remarks,
              );
              return (
                <li
                  className={cn(
                    "flex flex-col gap-1.5 px-3 py-2.5",
                    !isLiveStock(item.stockStatus) && "text-muted-foreground",
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-x-2 font-semibold text-foreground">
                        {display.name}
                        {item.isLowStock ? <LowBadge /> : null}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {item.medicationBrandName} · {item.location}
                      </p>
                    </div>
                    <p className="shrink-0 font-semibold whitespace-nowrap text-foreground tabular-nums">
                      {formatQuantity(item.quantity, item.unit)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <ExpiryDate
                      expiry={item.expiry}
                      flagged={isLiveStock(item.stockStatus)}
                    />
                    <StockStatusBadge status={item.stockStatus} />
                  </div>
                  {display.remarks ? (
                    <p className="text-sm text-muted-foreground">
                      {display.remarks}
                    </p>
                  ) : null}
                  {actionsFor(item, "grid grid-cols-2 [&>button]:w-full")}
                </li>
              );
            }}
          />
        )}
      </QueryStateView>
    </StockArea>
  );
}

export default MedicationStockBasePage;
