import { useMemo, useState } from "react";
import { createColumnHelper } from "@tanstack/react-table";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { cn } from "cn";
import DataTable from "@/components/data-table/DataTable";
import QueryStateView from "@/components/interactive/QueryStateView";
import { Button } from "@/components/ui/button";
import BrandFormModal from "@/components/medication-brands/BrandFormModal";
import DeleteBrandDialog from "@/components/medication-brands/DeleteBrandDialog";
import { StockArea } from "@/components/medication-stock/StockArea";
import { formatQuantity } from "@/components/medication-stock/quantity";
import { RowGoneDialog } from "@/components/medication-stock/RowGoneDialog";
import { MAX_STOCK_PAGE_SIZE } from "@/lib/constants/medicationStock";
import { availableQuantityBy } from "@/lib/domain/medicationStock";
import { useMachine } from "@/lib/machines/machine";
import { openRowId, rowDialogMachine } from "@/lib/machines/rowDialog";
import { trpc } from "@/utils/trpc";
import type { MedicationBrandRouterListWithActiveIngredientNameItem } from "@/utils/trpc-types";

type Brand = MedicationBrandRouterListWithActiveIngredientNameItem;
/** `activeStock`: available stock (see `isAvailableStock`); undefined until stock loads. */
type BrandView = Brand & { activeStock: number | undefined };

const EMPTY_MESSAGE =
  "No medication brands found. Seed the database or add a new record.";

const columnHelper = createColumnHelper<BrandView>();

const dialogMachine = rowDialogMachine<"edit" | "delete">();

const BRAND_GONE_MESSAGE =
  "This brand is no longer in the list. It may have been deleted; close this and check the list again.";

function BrandActions({
  brand,
  onEdit,
  onDelete,
  className,
}: {
  brand: Brand;
  onEdit: () => void;
  onDelete: () => void;
  className?: string;
}) {
  return (
    <div className={cn("flex gap-1.5", className)}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        title={`Edit ${brand.name}`}
        onClick={onEdit}
      >
        <Pencil aria-hidden />
        Edit
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        title={`Delete ${brand.name}`}
        onClick={onDelete}
        className="text-destructive hover:text-destructive"
      >
        <Trash2 aria-hidden />
        Delete
      </Button>
    </div>
  );
}

/** The brands each active ingredient is stocked as. */
function MedicationBrandsBasePage() {
  const {
    data: brands,
    isLoading,
    isError,
    refetch,
  } = trpc.medicationBrandRouter.listWithActiveIngredientName.useQuery();
  const { data: stockPage } =
    trpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery({
      page: 1,
      pageSize: MAX_STOCK_PAGE_SIZE,
    });
  const stock = stockPage?.items;

  const [dialog, send] = useMachine(dialogMachine);
  const close = () => send({ type: "close" });

  // Expiry is judged against when the page opened, read once so rendering
  // stays pure.
  const [now] = useState(() => new Date());
  const rows = useMemo<BrandView[]>(() => {
    // Available stock per brand: what an order could take now.
    const totals = availableQuantityBy(
      stock ?? [],
      (item) => item.medicationBrandId,
      now,
    );
    return (brands ?? []).map((brand) => ({
      ...brand,
      activeStock: stock ? (totals.get(brand.id) ?? 0) : undefined,
    }));
  }, [brands, stock, now]);

  // Dialogs read the live row by id, never a copy taken when they opened.
  const editId = openRowId(dialog, "edit");
  const deleteId = openRowId(dialog, "delete");
  const editing = brands?.find((brand) => brand.id === editId);
  const deleting = brands?.find((brand) => brand.id === deleteId);

  const actionsFor = (brand: Brand, className?: string) => (
    <BrandActions
      brand={brand}
      onEdit={() => send({ type: "open", mode: "edit", id: brand.id })}
      onDelete={() => send({ type: "open", mode: "delete", id: brand.id })}
      className={className}
    />
  );

  const columns = [
    columnHelper.accessor("name", {
      header: "Brand",
      cell: ({ getValue }) => (
        <span className="font-semibold text-foreground">{getValue()}</span>
      ),
    }),
    columnHelper.accessor("activeIngredientName", {
      header: "Active Ingredient",
    }),
    columnHelper.accessor("unitOfMeasurement", {
      header: "Unit",
    }),
    columnHelper.accessor((brand) => brand.activeStock ?? -1, {
      id: "activeStock",
      header: "Available",
      cell: ({ row }) => (
        <span
          className={cn(
            "whitespace-nowrap tabular-nums",
            row.original.activeStock === 0 && "text-muted-foreground",
          )}
        >
          {formatQuantity(
            row.original.activeStock,
            row.original.unitOfMeasurement,
          )}
        </span>
      ),
    }),
    columnHelper.accessor((brand) => brand.remarks ?? "", {
      id: "remarks",
      header: "Remarks",
      enableSorting: false,
      meta: { className: "max-lg:hidden" },
      cell: ({ getValue }) => (
        <span className="line-clamp-2 max-w-64 text-xs whitespace-normal">
          {getValue()}
        </span>
      ),
    }),
    columnHelper.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableSorting: false,
      cell: ({ row }) => actionsFor(row.original, "justify-end"),
    }),
  ];

  return (
    <StockArea
      tab="brands"
      actions={
        <Button onClick={() => send({ type: "create" })}>
          <Plus aria-hidden />
          Add Brand
        </Button>
      }
    >
      {dialog.kind === "create" && <BrandFormModal onClose={close} />}
      {editId !== null &&
        (editing ? (
          <BrandFormModal brand={editing} onClose={close} />
        ) : (
          <RowGoneDialog
            title="Edit Brand"
            message={BRAND_GONE_MESSAGE}
            onClose={close}
          />
        ))}
      {deleteId !== null &&
        (deleting ? (
          <DeleteBrandDialog brand={deleting} onClose={close} />
        ) : (
          <RowGoneDialog
            title="Delete Brand"
            message={BRAND_GONE_MESSAGE}
            onClose={close}
          />
        ))}
      <QueryStateView
        isLoading={isLoading}
        isError={isError}
        isEmpty={!brands || brands.length === 0}
        loadingMessage="Loading brands..."
        emptyMessage={EMPTY_MESSAGE}
        onRetry={refetch}
      >
        <DataTable
          columns={columns}
          data={rows}
          getRowId={(brand) => String(brand.id)}
          emptyMessage={EMPTY_MESSAGE}
          mobileListLabel="Medication brands"
          mobileCard={(brand) => (
            <li className="flex flex-col gap-1.5 px-3 py-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">{brand.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {brand.activeIngredientName} · {brand.unitOfMeasurement}
                  </p>
                </div>
                {brand.activeStock !== undefined ? (
                  <p className="shrink-0 text-right text-sm whitespace-nowrap tabular-nums">
                    <span className="block text-xs text-muted-foreground">
                      Available
                    </span>
                    {formatQuantity(brand.activeStock, brand.unitOfMeasurement)}
                  </p>
                ) : null}
              </div>
              {brand.remarks ? (
                <p className="text-sm text-muted-foreground">{brand.remarks}</p>
              ) : null}
              {actionsFor(brand, "grid grid-cols-2 [&>button]:w-full")}
            </li>
          )}
        />
      </QueryStateView>
    </StockArea>
  );
}

export default MedicationBrandsBasePage;
