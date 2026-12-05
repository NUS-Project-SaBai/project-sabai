import { createColumnHelper } from "@tanstack/react-table";
import { trpc } from "@/utils/trpc";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import LoadingSpinner from "@/components/LoadingSpinner";
import DataTable from "@/components/data-table/DataTable";
import AddPartnerModal from "@/components/referral-partners/AddPartnerModal";
import PartnerRow from "@/components/referral-partners/PartnerRow";
import { paths } from "@/utils/paths";
import type { ReferralPartnersRouterListItem } from "@/utils/trpc-types";

const columnHelper = createColumnHelper<ReferralPartnersRouterListItem>();

const columns = [
  columnHelper.accessor("name", {
    header: "Name",
  }),
  columnHelper.accessor((partner) => partner.remarks ?? "", {
    id: "remarks",
    header: "Remarks",
    enableSorting: false,
  }),
  columnHelper.accessor("isActive", {
    header: "Active",
  }),
  columnHelper.display({
    id: "actions",
    header: "Actions",
    enableSorting: false,
  }),
];

function ReferralPartnersPage() {
  const {
    data: partners,
    isLoading,
    isError,
  } = trpc.referralPartnersRouter.list.useQuery();

  function renderContent() {
    if (isError) {
      return <h1 className="text-red-500">An error has occurred!</h1>;
    }

    if (isLoading) {
      return (
        <LoadingSpinner
          message="Loading referral partners..."
          className="p-12"
        />
      );
    }

    if (!partners || partners.length === 0) {
      return (
        <div className="p-12 text-center text-slate-500">
          No referral partner found. Add a new record to get started.
        </div>
      );
    }

    return (
      <div className="overflow-x-auto">
        <DataTable
          columns={columns}
          data={partners}
          getRowId={(partner) => partner.id}
          emptyMessage="No referral partner found. Add a new record to get started."
          mobileListLabel="Referral partners"
          mobileTitle={(partner) => partner.name}
          mobileFields={(partner) => [
            ...(partner.remarks
              ? [{ label: "Remarks", value: partner.remarks }]
              : []),
            { label: "Active", value: partner.isActive ? "Yes" : "No" },
          ]}
          renderRow={(partner) => <PartnerRow {...partner} />}
        />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-slate-50 p-4 sm:p-6 lg:p-8">
      <PageTitle title="Referral Partners" />
      <div className="max-w-5xl">
        <PageHeader
          breadcrumbs={[
            { label: "Home", href: "/" },
            { label: "Settings", href: paths.settings() },
            { label: "Referral Partners" },
          ]}
          title="Referral Partners"
          description="Manage referral partners."
          actions={<AddPartnerModal />}
        />
        <div className="rounded-lg border bg-card">{renderContent()}</div>
      </div>
    </div>
  );
}

export default ReferralPartnersPage;
