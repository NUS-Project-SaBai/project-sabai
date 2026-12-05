import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { Button } from "@/components/interactive/Button/Button";
import QueryStateView from "@/components/interactive/QueryStateView";
import SearchInput from "@/components/interactive/inputs/SearchInput";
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
  const [modalIsOpen, setModalIsOpen] = useState(false);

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
  const [searchText, setSearchText] = useState("");
  const search = searchText.trim();
  const {
    data: stock,
    isLoading,
    isError,
    isPlaceholderData,
    refetch,
  } = trpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery(
    { page, pageSize: STOCK_PAGE_SIZE, ...(search && { search }) },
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

  return (
    <div className="min-h-dvh flex-1 p-4 sm:p-6 lg:p-8">
      <PageTitle title="Medication Stock" />
      <Header />
      <QueryStateView
        isLoading={isLoading}
        isError={isError}
        isEmpty={!stock || stock.total === 0}
        loadingMessage="Loading stock..."
        emptyMessage={
          search
            ? "No stock matches your search."
            : "No stock found. Seed the database or add a new record."
        }
        onRetry={refetch}
      >
        {stock ? (
          <>
            {splittingStock && (
              <SplittingModal
                onClose={() => setSplittingStock(null)}
                stock={splittingStock}
              />
            )}
            {/* Halved cell padding leaves room for remarks. Qty, Expiry, State
                and Actions (Save + Cancel side by side) fit their content;
                Remarks takes what is left. */}
            <table
              className={clsx(
                "w-full table-fixed divide-y divide-slate-200 [&_td]:px-3 [&_th]:px-3",
                isPlaceholderData && "opacity-60",
              )}
              aria-busy={isPlaceholderData}
            >
              <colgroup>
                <col className="w-[12%]" />
                <col className="w-[12%]" />
                <col className="w-[12%]" />
                <col className="w-18" />
                <col className="w-28" />
                <col className="w-23" />
                <col />
                <col className="w-39" />
              </colgroup>
              <TableHeader
                headers={[
                  "Active Ingredient",
                  "Brand",
                  "Location",
                  "Qty",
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
    <div className="min-h-dvh flex-1 p-4 sm:p-6 lg:p-8">
      <PageTitle title="Medication Stock" />
      <Header />
      <SearchInput
        searchText={searchText}
        setSearchText={(text) => {
          setSearchText(text);
          setPage(1);
        }}
        ariaLabel="Search medication stock"
        placeholder="Search ingredient, brand, location or remarks…"
        className="mb-4"
      />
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
