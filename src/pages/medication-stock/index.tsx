import { createColumnHelper } from "@tanstack/react-table";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import DataTable from "@/components/data-table/DataTable";
import { Button } from "@/components/interactive/Button/Button";
import QueryStateView from "@/components/interactive/QueryStateView";
import CreateModal from "@/components/medication-stock/CreateModal";
import SplittingModal from "@/components/medication-stock/SplittingModal";
import StockRow from "@/components/medication-stock/StockRow";
import { trpc } from "@/utils/trpc";
import Link from "next/link";
import { paths } from "@/utils/paths";
import { useState } from "react";
import type { MedicationStockWithBrandAndActiveIngredient } from "@/types/medication-stock";

const columnHelper =
  createColumnHelper<MedicationStockWithBrandAndActiveIngredient>();

const columns = [
  columnHelper.accessor((item) => item.medicationActiveIngredientName, {
    id: "activeIngredient",
    header: "Active Ingredient",
  }),
  columnHelper.accessor((item) => item.medicationBrandName, {
    id: "brand",
    header: "Brand",
  }),
  columnHelper.accessor("location", {
    header: "Location",
  }),
  columnHelper.accessor("quantity", {
    header: "Quantity",
  }),
  columnHelper.accessor("expiry", {
    header: "Expiry",
  }),
  columnHelper.accessor("stockStatus", {
    header: "State",
  }),
  columnHelper.accessor((item) => item.remarks ?? "", {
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

function Header() {
  const [modalIsOpen, setModalIsOpen] = useState<boolean>(false);

  return (
    <>
      {modalIsOpen && <CreateModal setModalIsOpen={setModalIsOpen} />}
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Medication Stock" },
        ]}
        title="Medication Stock"
        description="Manage medication stock."
        actions={
          <Button
            onClick={() => setModalIsOpen(true)}
            title="Add Stock"
            colour="indigo"
          />
        }
      />
    </>
  );
}

function MedicationStockBasePage() {
  const {
    data: stock,
    isLoading,
    isError,
    refetch,
  } = trpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery();

  const [splittingStock, setSplittingStock] =
    useState<MedicationStockWithBrandAndActiveIngredient | null>(null);

  function renderContent() {
    return (
      <QueryStateView
        isLoading={isLoading}
        isError={isError}
        isEmpty={!stock || stock.length === 0}
        loadingMessage="Loading stock..."
        emptyMessage="No stock found. Seed the database or add a new record."
        onRetry={refetch}
      >
        {stock ? (
          <div className="overflow-x-auto">
            {splittingStock && (
              <SplittingModal
                onClose={() => setSplittingStock(null)}
                stock={splittingStock}
              />
            )}
            <DataTable
              columns={columns}
              data={stock}
              getRowId={(item) => String(item.id)}
              emptyMessage="No stock found. Seed the database or add a new record."
              renderRow={(item) => (
                <StockRow item={item} setSplittingStock={setSplittingStock} />
              )}
            />
          </div>
        ) : null}
      </QueryStateView>
    );
  }

  return (
    <div className="min-h-dvh flex-1 p-4 sm:p-6 lg:p-8">
      <PageTitle title="Medication Stock" />
      <Header />
      {renderContent()}
      <div className="mt-8">
        <Link
          href={paths.medicationBrands()}
          className="mb-2 inline-block px-4 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 mr-3"
        >
          Manage Brands
        </Link>
        <Link
          href={paths.medicationActiveIngredients()}
          className="inline-block px-4 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 mr-3"
        >
          Manage Active Ingredients
        </Link>
      </div>
    </div>
  );
}

export default MedicationStockBasePage;
