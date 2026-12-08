import { ReactNode } from "react";
import { useRouter } from "next/router";
import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import QueryStateView from "@/components/interactive/QueryStateView";
import { ReferralList } from "@/components/referrals/ReferralList";
import { ReferralRunsView } from "@/components/referrals/ReferralRunsView";
import {
  ReferralViewToggle,
  type ReferralView,
} from "@/components/referrals/ReferralViewToggle";
import ReferralsLayout from "@/components/referrals/ReferralsLayout";
import { trpc } from "@/utils/trpc";

function ReferralsPage() {
  const router = useRouter();
  // Kept in the URL so refreshing, going back, or sharing the link keeps it.
  const view: ReferralView = router.query.view === "runs" ? "runs" : "list";

  const setView = (next: ReferralView) => {
    router.replace(
      {
        pathname: router.pathname,
        query: next === "runs" ? { view: next } : {},
      },
      undefined,
      { shallow: true },
    );
  };

  const {
    data: referrals,
    isLoading,
    isError,
    refetch,
  } = trpc.referralRouter.list.useQuery();

  function renderContent() {
    return (
      <QueryStateView
        isLoading={isLoading}
        isError={isError}
        isEmpty={!referrals || referrals.length === 0}
        loadingMessage="Loading referrals..."
        emptyMessage="No referrals yet. Referrals made during consults or dental visits will appear here."
        onRetry={refetch}
      >
        {referrals ? (
          view === "runs" ? (
            <ReferralRunsView referrals={referrals} />
          ) : (
            <ReferralList referrals={referrals} />
          )
        ) : null}
      </QueryStateView>
    );
  }

  return (
    <div className="min-h-screen flex-1 p-4 sm:p-6">
      <PageTitle title="Referrals" />
      <PageHeader
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Referrals" }]}
        title="Referrals"
        description="Track patients referred for further care."
        actions={<ReferralViewToggle view={view} onChange={setView} />}
      />
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {renderContent()}
      </div>
    </div>
  );
}

ReferralsPage.getLayout = (page: ReactNode) =>
  withDefaultLayout(<ReferralsLayout>{page}</ReferralsLayout>);

export default ReferralsPage;
