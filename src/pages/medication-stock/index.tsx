import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/interactive/Button/Button";
import LoadingSpinner from "@/components/LoadingSpinner";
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
  } = trpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery();

  const [splittingStock, setSplittingStock] =
    useState<MedicationStockWithBrandAndActiveIngredient | null>(null);

  function renderContent() {
    if (isError) {
      return <h1 className="text-red-500">An error has occurred!</h1>;
    }

    if (isLoading) {
      return <LoadingSpinner message="Loading stock..." className="p-12" />;
    }

    if (!stock || stock.length === 0) {
      return (
        <div className="p-12 text-center text-slate-500">
          No stock found. Seed the database or add a new record.
        </div>
      );
    }

    return (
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
    );
  }

  return (
    <div className="min-h-screen flex-1 p-8">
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
