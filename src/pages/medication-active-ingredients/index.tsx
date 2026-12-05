import { createColumnHelper } from "@tanstack/react-table";
import { trpc } from "@/utils/trpc";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import LoadingSpinner from "@/components/LoadingSpinner";
import DataTable from "@/components/data-table/DataTable";
import AddIngredientModal from "@/components/medication-active-ingredients/AddIngredientModal";
import IngredientRow from "@/components/medication-active-ingredients/IngredientRow";
import type { MedicationActiveIngredientsRouterListItem } from "@/utils/trpc-types";

const columnHelper =
  createColumnHelper<MedicationActiveIngredientsRouterListItem>();

const columns = [
  columnHelper.accessor("id", {
    header: "Active Ingredient ID",
  }),
  columnHelper.accessor("name", {
    header: "Active Ingredient Name",
  }),
  columnHelper.accessor("unitOfMeasurement", {
    header: "Unit of Measurement",
  }),
  columnHelper.accessor("fallBelow", {
    header: "Fall Below",
  }),
  columnHelper.accessor((ingredient) => ingredient.remarks ?? "", {
    id: "remarks",
    header: "Remarks",
    enableSorting: false,
  }),
  columnHelper.display({
    id: "actions",
    header: "Actions",
    enableSorting: false,
  }),
];

function MedicationActiveIngredientsBasePage() {
  const {
    data: ingredients,
    isLoading,
    isError,
  } = trpc.medicationActiveIngredientsRouter.list.useQuery();

  function renderContent() {
    if (isError) {
      return <h1 className="text-red-500">An error has occurred!</h1>;
    }

    if (isLoading) {
      return (
        <LoadingSpinner
          message="Loading active ingredients..."
          className="p-12"
        />
      );
    }

    if (!ingredients || ingredients.length === 0) {
      return (
        <div className="p-12 text-center text-slate-500">
          No active ingredient found. Seed the database or add a new record.
        </div>
      );
    }

    return (
      <div className="overflow-x-auto">
        <DataTable
          columns={columns}
          data={ingredients}
          getRowId={(ingredient) => String(ingredient.id)}
          emptyMessage="No active ingredient found. Seed the database or add a new record."
          mobileListLabel="Active ingredients"
          mobileTitle={(ingredient) => ingredient.name}
          mobileFields={(ingredient) => [
            { label: "Unit", value: ingredient.unitOfMeasurement },
            {
              label: "Fall below",
              value: (
                <span className="tabular-nums">{ingredient.fallBelow}</span>
              ),
            },
            ...(ingredient.remarks
              ? [{ label: "Remarks", value: ingredient.remarks }]
              : []),
          ]}
          renderRow={(ingredient) => <IngredientRow {...ingredient} />}
        />
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex-1 p-4 sm:p-6 lg:p-8">
      <PageTitle title="Medication Active Ingredient" />
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Medication Stock", href: "/medication-stock" },
          { label: "Medication Active Ingredients" },
        ]}
        title="Medication Active Ingredient"
        description="Manage medication active ingredients."
        actions={<AddIngredientModal />}
      />
      {renderContent()}
    </div>
  );
}

export default MedicationActiveIngredientsBasePage;
