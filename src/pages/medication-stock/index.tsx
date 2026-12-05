import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/interactive/Button/Button";
import LoadingSpinner from "@/components/LoadingSpinner";
import CreateModal from "@/components/medication-stock/CreateModal";
import SplittingModal from "@/components/medication-stock/SplittingModal";
import TableCell from "@/components/TableCell";
import TableHeader from "@/components/TableHeader";
import TableRow from "@/components/TableRow";
import Pagination, { getTotalPages } from "@/components/Pagination";
import { trpc } from "@/utils/trpc";
import Link from "next/link";
import { paths } from "@/utils/paths";
import { SetStateAction, useState } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import { STOCK_PAGE_SIZE } from "@/lib/constants/medicationStock";
import {
  MedicationStockWithBrandAndActiveIngredient,
  StockStatus,
  stockStatusDropdown,
} from "@/types/medication-stock";
import { FormProvider, SubmitHandler, useForm } from "react-hook-form";
import EditableCell from "@/components/interactive/EditableCell";
import { RHFDropdown } from "@/components/interactive/RHF/RHFDropdown";
import toast from "react-hot-toast";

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
    if (isError) {
      return <h1 className="text-red-500">An error has occurred!</h1>;
    }

    if (isLoading) {
      return <LoadingSpinner message="Loading stock..." className="p-12" />;
    }

    if (!stock || stock.total === 0) {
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
        <table
          className={`min-w-full divide-y divide-slate-200 ${isPlaceholderData ? "opacity-60" : ""}`}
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
              <Row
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
      </div>
    );
  }

  return (
    <div className="min-h-screen flex-1 p-8">
      <Header />
      {renderContent()}
      <div className="mt-8">
        <button
          type="submit"
          className={`mb-2 flex-1 px-4 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 mr-3`}
        >
          <Link
            href={paths.medicationBrands()}
            className="group flex items-center p-2 rounded-md"
          >
            <span>Manage Brands</span>
          </Link>
        </button>
        <button
          type="submit"
          className={`flex-1 px-4 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 mr-3`}
        >
          <Link
            href={paths.medicationActiveIngredients()}
            className="group flex items-center p-2 rounded-md"
          >
            <span>Manage Active Ingredients</span>
          </Link>
        </button>
      </div>
    </div>
  );
}

// Only able to edit location, stockStatus and remarks.
// All other fields are locked from editing.
type EditFormFields = {
  id: number;
  location: string;
  stockStatus: StockStatus;
  remarks: string;
};

function Row({
  item,
  setSplittingStock,
}: {
  item: MedicationStockWithBrandAndActiveIngredient;
  setSplittingStock: React.Dispatch<
    SetStateAction<MedicationStockWithBrandAndActiveIngredient | null>
  >;
}) {
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const form = useForm<EditFormFields>({
    values: {
      id: item.id,
      location: item.location,
      stockStatus: item.stockStatus,
      remarks: item.remarks ?? "",
    },
  });

  const { isDirty } = form.formState;

  const utils = trpc.useUtils();

  const updateMutation = trpc.medicationStockRouter.update.useMutation({
    onSuccess: () => {
      toast.success("Successfully updated!");
      utils.medicationStockRouter.listWithBrandAndActiveIngredient.invalidate();
      form.reset();
      setIsEditing(false);
    },
    onError: (err) => {
      console.error(err);
      toast.error(
        "An error has occurred while updating the stock. Refresh and try again.",
      );
    },
  });

  const handleSubmit: SubmitHandler<EditFormFields> = async (data) => {
    if (isDirty) {
      updateMutation.mutate(data);
    } else {
      toast.error("No fields changed!");
    }
  };

  return (
    <TableRow
      key={item.id}
      className={item.isLowStock ? "bg-red-50 hover:!bg-red-100" : ""}
    >
      <FormProvider {...form}>
        <TableCell>
          <span className="text-sm font-medium text-slate-900">
            {item.medicationActiveIngredientName}
          </span>
        </TableCell>
        <TableCell>
          <span className="text-sm font-medium text-slate-900">
            {item.medicationBrandName}
          </span>
        </TableCell>
        <TableCell>
          <span className="text-sm font-medium text-slate-900">
            <EditableCell
              isEditing={isEditing}
              name="location"
              type="text"
              value={form.getValues().location}
              label=""
              registerOptions={{
                required: true,
              }}
            />
          </span>
        </TableCell>
        <TableCell>
          <span className="text-sm font-medium text-slate-900">
            {item.quantity}
          </span>
        </TableCell>
        <TableCell>
          <span className="text-sm font-medium text-slate-900">
            {item.expiry?.toLocaleDateString()}
          </span>
        </TableCell>
        <TableCell>
          <span className="text-sm font-medium text-slate-900">
            {isEditing ? (
              <RHFDropdown
                name="stockStatus"
                label=""
                dropdownOptions={stockStatusDropdown}
              />
            ) : (
              form.getValues().stockStatus
            )}
          </span>
        </TableCell>
        <TableCell className="!whitespace-normal max-w-xs break-words">
          <span className="text-sm font-medium text-slate-900">
            <EditableCell
              isEditing={isEditing}
              name="remarks"
              type="text"
              value={form.getValues().remarks}
              label=""
              multiline
            />
          </span>
        </TableCell>
        <TableCell>
          {item.stockStatus === "reserved" ? (
            <span className="text-sm font-medium text-slate-900">
              Manage in Orders page
            </span>
          ) : item.stockStatus !== "dispensed" ? (
            <span className="text-sm font-medium text-slate-900 flex flex-row gap-2">
              {isEditing ? (
                <Button
                  onClick={() => {
                    form.handleSubmit(handleSubmit)();
                  }}
                  colour="emerald"
                  title="Save"
                  loading={updateMutation.isPending}
                />
              ) : (
                <Button
                  onClick={() => setIsEditing(true)}
                  colour="emerald"
                  title="Edit"
                />
              )}
              {isEditing ? (
                <Button
                  onClick={() => {
                    setIsEditing(false);
                    form.reset();
                  }}
                  colour="red"
                  title="Cancel"
                />
              ) : (
                <Button
                  onClick={() => setSplittingStock(item)}
                  colour="indigo"
                  title="Split"
                />
              )}
            </span>
          ) : null}
        </TableCell>
      </FormProvider>
    </TableRow>
  );
}

export default MedicationStockBasePage;
