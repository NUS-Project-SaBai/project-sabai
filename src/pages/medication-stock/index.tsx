import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { Button } from "@/components/interactive/Button/Button";
import QueryStateView from "@/components/interactive/QueryStateView";
import CreateModal from "@/components/medication-stock/CreateModal";
import SplittingModal from "@/components/medication-stock/SplittingModal";
import StockRow from "@/components/medication-stock/StockRow";
import TableHeader from "@/components/TableHeader";
import Pagination, { getTotalPages } from "@/components/Pagination";
import { trpc } from "@/utils/trpc";
import Link from "next/link";
import { paths } from "@/utils/paths";
import { useState } from "react";
import clsx from "clsx";
import { keepPreviousData } from "@tanstack/react-query";
import { STOCK_PAGE_SIZE } from "@/lib/constants/medicationStock";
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
  const [page, setPage] = useState(1);
  const {
    data: stock,
    isLoading,
    isError,
    isPlaceholderData,
    refetch,
  } = trpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery(
    { page, pageSize: STOCK_PAGE_SIZE },
    // Keep showing the current page while the next one loads.
    { placeholderData: keepPreviousData },
  );

  const totalPages = getTotalPages(stock?.total ?? 0, STOCK_PAGE_SIZE);

  // If stock is removed while viewing the last page, move back to a page that
  // exists. Adjusting state during render avoids rendering the empty page first.
  if (stock && !isPlaceholderData && page > totalPages) {
    setPage(totalPages);
  }

  const [splittingStock, setSplittingStock] =
    useState<MedicationStockWithBrandAndActiveIngredient | null>(null);

  function renderContent() {
    return (
      <QueryStateView
        isLoading={isLoading}
        isError={isError}
        isEmpty={!stock || stock.total === 0}
        loadingMessage="Loading stock..."
        emptyMessage="No stock found. Seed the database or add a new record."
        onRetry={refetch}
      >
        {stock ? (
          <>
            <div className="overflow-x-auto">
              {splittingStock && (
                <SplittingModal
                  onClose={() => setSplittingStock(null)}
                  stock={splittingStock}
                />
              )}
              <table
                className={clsx(
                  "min-w-full divide-y divide-slate-200",
                  isPlaceholderData && "opacity-60",
                )}
                aria-busy={isPlaceholderData}
              >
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
                  {stock.items.map((item) => (
                    <StockRow
                      key={item.id}
                      setSplittingStock={setSplittingStock}
                      item={item}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              pageSize={STOCK_PAGE_SIZE}
              total={stock.total}
              onPageChange={setPage}
            />
          </>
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
