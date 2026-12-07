import { useMemo, useState } from "react";
import { createColumnHelper } from "@tanstack/react-table";
import { Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import { cn } from "cn";
import DataTable from "@/components/data-table/DataTable";
import QueryStateView from "@/components/interactive/QueryStateView";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import IngredientFormModal from "@/components/medication-active-ingredients/IngredientFormModal";
import DeleteIngredientDialog from "@/components/medication-active-ingredients/DeleteIngredientDialog";
import { StockArea } from "@/components/medication-stock/StockArea";
import { formatQuantity } from "@/components/medication-stock/quantity";
import { RowGoneDialog } from "@/components/medication-stock/RowGoneDialog";
import { MAX_STOCK_PAGE_SIZE } from "@/lib/constants/medicationStock";
import { availableQuantityBy, stockLevel } from "@/lib/domain/medicationStock";
import { useMachine } from "@/lib/machines/machine";
import { openRowId, rowDialogMachine } from "@/lib/machines/rowDialog";
import { trpc } from "@/utils/trpc";
import type { MedicationActiveIngredientsRouterListItem } from "@/utils/trpc-types";

type Ingredient = MedicationActiveIngredientsRouterListItem;
type IngredientView = Ingredient & {
  /**
   * Available stock across brands (active, unexpired: see
   * `isAvailableStock`); undefined until the stock list loads.
   */
  activeStock: number | undefined;
  brandCount: number | undefined;
};

const EMPTY_MESSAGE =
  "No active ingredient found. Seed the database or add a new record.";

const columnHelper = createColumnHelper<IngredientView>();

const dialogMachine = rowDialogMachine<"edit" | "delete">();

const INGREDIENT_GONE_MESSAGE =
  "This active ingredient is no longer in the list. It may have been deleted; close this and check the list again.";

/**
 * "Out" at zero, "Low" at or below the threshold: the same `stockLevel` of
 * available stock the stock list flags and orders can take.
 */
function StockLevelBadge({ ingredient }: { ingredient: IngredientView }) {
  if (ingredient.activeStock === undefined) return null;
  const level = stockLevel(ingredient.activeStock, ingredient.fallBelow);
  if (level === "out") {
    return (
      <Badge variant="destructive">
        <TriangleAlert aria-hidden />
        Out
      </Badge>
    );
  }
  if (level === "low") {
    return (
      <Badge variant="warning">
        <TriangleAlert aria-hidden />
        Low
      </Badge>
    );
  }
  return null;
}

function IngredientActions({
  ingredient,
  onEdit,
  onDelete,
  className,
}: {
  ingredient: Ingredient;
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
        title={`Edit ${ingredient.name}`}
        onClick={onEdit}
      >
        <Pencil aria-hidden />
        Edit
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        title={`Delete ${ingredient.name}`}
        onClick={onDelete}
        className="text-destructive hover:text-destructive"
      >
        <Trash2 aria-hidden />
        Delete
      </Button>
    </div>
  );
}

/**
 * What doctors order by: the unit it is counted in, the level at which it is
 * flagged as low, and how much is on the shelf now.
 */
function MedicationActiveIngredientsBasePage() {
  const {
    data: ingredients,
    isLoading,
    isError,
    refetch,
  } = trpc.medicationActiveIngredientsRouter.list.useQuery();
  const { data: stockPage } =
    trpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery({
      page: 1,
      pageSize: MAX_STOCK_PAGE_SIZE,
    });
  const stock = stockPage?.items;
  const { data: brands } =
    trpc.medicationBrandRouter.listWithActiveIngredientName.useQuery();

  const [dialog, send] = useMachine(dialogMachine);
  const close = () => send({ type: "close" });

  // Expiry is judged against when the page opened, read once so rendering
  // stays pure.
  const [now] = useState(() => new Date());
  const rows = useMemo<IngredientView[]>(() => {
    const totals = availableQuantityBy(
      stock ?? [],
      (item) => item.medicationActiveIngredientId,
      now,
    );
    const brandCounts = new Map<number, number>();
    for (const brand of brands ?? []) {
      brandCounts.set(
        brand.activeIngredientId,
        (brandCounts.get(brand.activeIngredientId) ?? 0) + 1,
      );
    }
    return (ingredients ?? []).map((ingredient) => ({
      ...ingredient,
      activeStock: stock ? (totals.get(ingredient.id) ?? 0) : undefined,
      brandCount: brands ? (brandCounts.get(ingredient.id) ?? 0) : undefined,
    }));
  }, [ingredients, stock, brands, now]);

  // Dialogs read the live row by id, never a copy taken when they opened.
  const editId = openRowId(dialog, "edit");
  const deleteId = openRowId(dialog, "delete");
  const editing = ingredients?.find((ingredient) => ingredient.id === editId);
  const deleting = ingredients?.find(
    (ingredient) => ingredient.id === deleteId,
  );

  const actionsFor = (ingredient: Ingredient, className?: string) => (
    <IngredientActions
      ingredient={ingredient}
      onEdit={() => send({ type: "open", mode: "edit", id: ingredient.id })}
      onDelete={() => send({ type: "open", mode: "delete", id: ingredient.id })}
      className={className}
    />
  );

  const columns = [
    columnHelper.accessor("name", {
      header: "Active Ingredient",
      cell: ({ getValue }) => (
        <span className="font-semibold text-foreground">{getValue()}</span>
      ),
    }),
    columnHelper.accessor("unitOfMeasurement", {
      header: "Unit",
    }),
    columnHelper.accessor("fallBelow", {
      header: "Low at",
      cell: ({ row }) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatQuantity(
            row.original.fallBelow,
            row.original.unitOfMeasurement,
          )}
        </span>
      ),
    }),
    columnHelper.accessor((ingredient) => ingredient.activeStock ?? -1, {
      id: "activeStock",
      header: "Available",
      cell: ({ row }) => (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 whitespace-nowrap tabular-nums">
          {formatQuantity(
            row.original.activeStock,
            row.original.unitOfMeasurement,
          )}
          <StockLevelBadge ingredient={row.original} />
        </span>
      ),
    }),
    columnHelper.accessor((ingredient) => ingredient.brandCount ?? -1, {
      id: "brands",
      header: "Brands",
      meta: { className: "max-md:hidden" },
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.brandCount ?? "–"}</span>
      ),
    }),
    columnHelper.accessor((ingredient) => ingredient.remarks ?? "", {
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
      tab="ingredients"
      actions={
        <Button onClick={() => send({ type: "create" })}>
          <Plus aria-hidden />
          Add Active Ingredient
        </Button>
      }
    >
      {dialog.kind === "create" && <IngredientFormModal onClose={close} />}
      {editId !== null &&
        (editing ? (
          <IngredientFormModal ingredient={editing} onClose={close} />
        ) : (
          <RowGoneDialog
            title="Edit Active Ingredient"
            message={INGREDIENT_GONE_MESSAGE}
            onClose={close}
          />
        ))}
      {deleteId !== null &&
        (deleting ? (
          <DeleteIngredientDialog ingredient={deleting} onClose={close} />
        ) : (
          <RowGoneDialog
            title="Delete Active Ingredient"
            message={INGREDIENT_GONE_MESSAGE}
            onClose={close}
          />
        ))}
      <QueryStateView
        isLoading={isLoading}
        isError={isError}
        isEmpty={!ingredients || ingredients.length === 0}
        loadingMessage="Loading active ingredients..."
        emptyMessage={EMPTY_MESSAGE}
        onRetry={refetch}
      >
        <DataTable
          columns={columns}
          data={rows}
          getRowId={(ingredient) => String(ingredient.id)}
          emptyMessage={EMPTY_MESSAGE}
          mobileListLabel="Active ingredients"
          mobileCard={(ingredient) => (
            <li className="flex flex-col gap-1.5 px-3 py-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">
                    {ingredient.name}
                  </p>
                  <p className="text-sm text-muted-foreground tabular-nums">
                    {ingredient.unitOfMeasurement} · low at{" "}
                    {formatQuantity(
                      ingredient.fallBelow,
                      ingredient.unitOfMeasurement,
                    )}
                  </p>
                </div>
                {ingredient.activeStock !== undefined ? (
                  <div className="flex shrink-0 flex-col items-end text-sm whitespace-nowrap tabular-nums">
                    <span className="text-xs text-muted-foreground">
                      Available
                    </span>
                    <span className="flex items-center gap-1.5">
                      <StockLevelBadge ingredient={ingredient} />
                      {formatQuantity(
                        ingredient.activeStock,
                        ingredient.unitOfMeasurement,
                      )}
                    </span>
                  </div>
                ) : null}
              </div>
              {ingredient.remarks ? (
                <p className="text-sm text-muted-foreground">
                  {ingredient.remarks}
                </p>
              ) : null}
              {actionsFor(ingredient, "grid grid-cols-2 [&>button]:w-full")}
            </li>
          )}
        />
      </QueryStateView>
    </StockArea>
  );
}

export default MedicationActiveIngredientsBasePage;
