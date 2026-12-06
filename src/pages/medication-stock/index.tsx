import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { Button } from "@/components/interactive/Button/Button";
import QueryStateView from "@/components/interactive/QueryStateView";
import CreateModal from "@/components/medication-stock/CreateModal";
import SplittingModal from "@/components/medication-stock/SplittingModal";
import StockRow from "@/components/medication-stock/StockRow";
import TableHeader from "@/components/TableHeader";
import { trpc } from "@/utils/trpc";
import Link from "next/link";
import { paths } from "@/utils/paths";
import { useState } from "react";
import { MedicationStockWithBrandAndActiveIngredient } from "@/types/medication-stock";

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
            <table className="min-w-full divide-y divide-slate-200">
              <TableHeader
                headers={[
                  "Active Ingredient",
                  "Brand",
                  "Location",
                  "Quantity",
                  "Expiry",
                  "State",
                  "Remarks",
                  "Actions",
                ]}
              />
              <tbody className="bg-white divide-y divide-slate-200">
                {stock.map((item) => (
                  <StockRow
                    key={item.id}
                    setSplittingStock={setSplittingStock}
                    item={item}
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </QueryStateView>
    );
  }

  return (
    <div className="min-h-screen flex-1 p-8">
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
