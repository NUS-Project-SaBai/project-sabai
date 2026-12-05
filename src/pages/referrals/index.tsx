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
        emptyMessage="No referrals yet. Referrals made during consults will appear here."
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
    <div className="min-h-dvh flex-1 p-4 sm:p-6">
      <PageTitle title="Referrals" />
      <PageHeader
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Referrals" }]}
        title="Referrals"
        description="Track patients referred for further care."
        actions={<ReferralViewToggle view={view} onChange={setView} />}
      />
      <div className="overflow-hidden rounded-lg border bg-card">
        <QueryStateView
          isLoading={isLoading}
          isError={isError}
          isEmpty={!referrals || referrals.length === 0}
          loadingMessage="Loading referrals..."
          emptyMessage="No referrals yet. Referrals made during consults will appear here."
          onRetry={refetch}
        >
          {referrals ? (
            <DataTable
              columns={columns}
              data={referrals}
              getRowId={(referral) => String(referral.id)}
              emptyMessage="No referrals yet. Referrals made during consults will appear here."
              mobileCard={(referral) => (
                <PatientCard
                  pictureUrl={referral.patientImageUrl}
                  patientCode={
                    <PatientCode
                      villageCode={referral.villageCode}
                      villageColorHex={referral.villageColorHex}
                      id={referral.patientId}
                    />
                  }
                  name={referral.patientName}
                >
                  <div className="space-y-1 text-sm">
                    <p className="text-slate-600">
                      Referred for: {referral.referredFor}
                    </p>
                    <p className="text-slate-500">
                      Visited on: {formatVisitDate(referral.consultDate)}
                    </p>
                  </div>
                  <div className="w-full">
                    <ReferralStateDropdown
                      referralId={referral.id}
                      referralState={referral.referralState}
                    />
                  </div>
                  <ReferralLinks referral={referral} />
                </PatientCard>
              )}
            />
          ) : null}
        </QueryStateView>
      </div>
    </div>
  );
}

ReferralsPage.getLayout = (page: ReactNode) =>
  withDefaultLayout(<ReferralsLayout>{page}</ReferralsLayout>);

export default ReferralsPage;
