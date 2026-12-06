import { createColumnHelper } from "@tanstack/react-table";
import { trpc } from "@/utils/trpc";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { AppPanel } from "@/components/app/AppPanel";
import QueryStateView from "@/components/interactive/QueryStateView";
import DataTable from "@/components/data-table/DataTable";
import AddPartnerModal from "@/components/referral-partners/AddPartnerModal";
import PartnerRow, {
  PartnerCard,
} from "@/components/referral-partners/PartnerRow";
import { paths } from "@/utils/paths";
import type { ReferralPartnersRouterListItem } from "@/utils/trpc-types";

const EMPTY_MESSAGE =
  "No referral partner found. Add a new record to get started.";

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
    header: "Status",
  }),
  columnHelper.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    enableSorting: false,
  }),
];

function ReferralPartnersPage() {
  const {
    data: partners,
    isLoading,
    isError,
    refetch,
  } = trpc.referralPartnersRouter.list.useQuery();

  return (
    <div className="flex max-w-5xl flex-col">
      <PageTitle title="Referral Partners" />
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: paths.home() },
          { label: "Settings", href: paths.settings() },
          { label: "Referral Partners" },
        ]}
        title="Referral Partners"
        actions={<AddPartnerModal />}
      />
      <AppPanel flush>
        <QueryStateView
          isLoading={isLoading}
          isError={isError && !partners}
          isEmpty={!partners || partners.length === 0}
          loadingMessage="Loading referral partners..."
          emptyMessage={EMPTY_MESSAGE}
          onRetry={refetch}
        >
          <DataTable
            columns={columns}
            data={partners ?? []}
            getRowId={(partner) => partner.id}
            emptyMessage={EMPTY_MESSAGE}
            mobileListLabel="Referral partners"
            mobileCard={(partner) => <PartnerCard {...partner} />}
            renderRow={(partner) => <PartnerRow {...partner} />}
          />
        </QueryStateView>
      </AppPanel>
    </div>
  );
}

export default ReferralPartnersPage;
