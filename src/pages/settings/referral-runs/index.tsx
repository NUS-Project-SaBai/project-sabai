import { trpc } from "@/utils/trpc";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { AppPanel } from "@/components/app/AppPanel";
import QueryStateView from "@/components/interactive/QueryStateView";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import AddClinicDayModal from "@/components/referral-runs/AddClinicDayModal";
import RunRow from "@/components/referral-runs/RunRow";
import { paths } from "@/utils/paths";

const EMPTY_MESSAGE =
  "No referral runs found. Add a clinic day to get started.";

function ReferralRunsPage() {
  const runsQuery = trpc.referralRunsRouter.list.useQuery();

  return (
    <div className="flex max-w-5xl flex-col">
      <PageTitle title="Referral Runs" />
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: paths.home() },
          { label: "Settings", href: paths.settings() },
          { label: "Referral Runs" },
        ]}
        title="Referral Runs"
        description="Manage the bus runs that take referred patients out on each clinic day."
        actions={<AddClinicDayModal />}
      />
      <AppPanel flush>
        <QueryStateView
          isLoading={runsQuery.isLoading}
          isError={runsQuery.isError}
          isEmpty={!runsQuery.data?.length}
          emptyMessage={EMPTY_MESSAGE}
          loadingMessage="Loading referral runs..."
          onRetry={runsQuery.refetch}
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Time</TableHead>
                <TableHead>Active</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(runsQuery.data ?? []).map((run) => (
                <RunRow key={run.id} {...run} />
              ))}
            </TableBody>
          </Table>
        </QueryStateView>
      </AppPanel>
    </div>
  );
}

export default ReferralRunsPage;
