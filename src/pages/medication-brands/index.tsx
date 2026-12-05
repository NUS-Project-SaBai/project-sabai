import { createColumnHelper } from "@tanstack/react-table";
import { trpc } from "@/utils/trpc";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import LoadingSpinner from "@/components/LoadingSpinner";
import DataTable from "@/components/data-table/DataTable";
import BrandRow from "@/components/medication-brands/BrandRow";
import AddBrandModal from "@/components/medication-brands/AddBrandModal";
import type { MedicationBrandRouterListWithActiveIngredientNameItem } from "@/utils/trpc-types";

const columnHelper =
  createColumnHelper<MedicationBrandRouterListWithActiveIngredientNameItem>();

const columns = [
  columnHelper.accessor("id", {
    header: "Brand ID",
  }),
  columnHelper.accessor("name", {
    header: "Brand Name",
  }),
  columnHelper.accessor("activeIngredientName", {
    header: "Active Ingredient Name",
  }),
  columnHelper.accessor("unitOfMeasurement", {
    header: "Unit of Measurement",
  }),
  columnHelper.accessor((brand) => brand.remarks ?? "", {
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
  return (
    <PageHeader
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Medication Stock", href: "/medication-stock" },
        { label: "Medication Brands" },
      ]}
      title="Medication Brands"
      description="Manage medication brands."
      actions={<AddBrandModal />}
    />
  );
}

function MedicationBrandsBasePage() {
  const {
    data: brands,
    isLoading,
    isError,
  } = trpc.medicationBrandRouter.listWithActiveIngredientName.useQuery();

  function renderContent() {
    if (isError) {
      return <h1 className="text-red-500">An error has occurred!</h1>;
    }

    if (isLoading) {
      return <LoadingSpinner message="Loading brands..." className="p-12" />;
    }

    if (!brands || brands.length === 0) {
      return (
        <div className="p-12 text-center text-slate-500">
          No medication brands found. Seed the database or add a new record.
        </div>
      );
    }

    return (
      <div className="overflow-x-auto">
        <DataTable
          columns={columns}
          data={brands}
          getRowId={(brand) => String(brand.id)}
          emptyMessage="No medication brands found. Seed the database or add a new record."
          mobileListLabel="Medication brands"
          mobileTitle={(brand) => brand.name}
          mobileFields={(brand) => [
            { label: "Ingredient", value: brand.activeIngredientName },
            { label: "Unit", value: brand.unitOfMeasurement },
            ...(brand.remarks
              ? [{ label: "Remarks", value: brand.remarks }]
              : []),
          ]}
          renderRow={(brand) => <BrandRow {...brand} />}
        />
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex-1 p-4 sm:p-6 lg:p-8">
      <PageTitle title="Medication Brands" />
      <Header />
      {renderContent()}
    </div>
  );
}

export default MedicationBrandsBasePage;
