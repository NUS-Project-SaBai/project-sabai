import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { AppPanel } from "@/components/app/AppPanel";
import BroadcastHistoryTable from "@/components/notifications/BroadcastHistoryTable";
import ComposeBroadcastForm from "@/components/notifications/ComposeBroadcastForm";
import { paths } from "@/utils/paths";

function NotificationsPage() {
  return (
    <div className="flex flex-col">
      <PageTitle title="Notifications" />
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: paths.home() },
          { label: "Notifications" },
        ]}
        title="Notifications"
      />
      <div className="grid gap-3 lg:grid-cols-[24rem_minmax(0,1fr)] lg:items-start">
        <AppPanel
          title="New broadcast"
          description="Shown to everyone signed in"
        >
          <ComposeBroadcastForm />
        </AppPanel>
        <AppPanel title="History" flush>
          <BroadcastHistoryTable />
        </AppPanel>
      </div>
    </div>
  );
}

export default NotificationsPage;
