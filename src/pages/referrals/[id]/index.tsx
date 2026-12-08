import { ReactNode } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import { HiOutlineEye } from "react-icons/hi2";
import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import QueryStateView from "@/components/interactive/QueryStateView";
import { AccordionSection } from "@/components/interactive/Accordion";
import { DetailRow } from "@/components/referrals/DetailRow";
import { ReferralOverviewSection } from "@/components/referrals/ReferralOverviewSection";
import { ReferralBoothSection } from "@/components/referrals/ReferralBoothSection";
import { ReferralPartySection } from "@/components/referrals/ReferralPartySection";
import { ReferralMoneySection } from "@/components/referrals/ReferralMoneySection";
import { ReferralStateDropdown } from "@/components/referrals/ReferralStateDropdown";
import { ReferralPdfLink } from "@/components/referrals/ReferralPdfLink";
import { ReferralRunDropdown } from "@/components/referrals/ReferralRunDropdown";
import ReferralsLayout from "@/components/referrals/ReferralsLayout";
import { formatPatientCode } from "@/lib/utils/patient";
import { formatVisitDate } from "@/lib/utils/visit";
import { trpc } from "@/utils/trpc";
import { paths } from "@/utils/paths";
import PatientDocuments from "@/components/patient-documents/PatientDocuments";

function ReferralDetailsPage() {
  const router = useRouter();
  const referralId = Number(router.query.id);

  const {
    data: referral,
    isLoading,
    isError,
    refetch,
  } = trpc.referralRouter.getById.useQuery(
    { id: referralId },
    { enabled: router.isReady && Number.isInteger(referralId) },
  );

  const isLoadingReferral = !router.isReady || isLoading;

  if (isLoadingReferral || isError || !referral) {
    return (
      <QueryStateView
        isLoading={isLoadingReferral}
        isError={isError}
        isEmpty={!isLoadingReferral && !isError && !referral}
        emptyMessage="Referral not found"
        loadingMessage="Loading referral..."
        onRetry={refetch}
      >
        {null}
      </QueryStateView>
    );
  }

  const patientCode = formatPatientCode(
    referral.villageCode,
    referral.patientId,
  );

  return (
    <div className="min-h-screen flex-1 p-4 sm:p-6">
      <PageTitle title="Referral Details" />
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Referrals", href: paths.referrals() },
          { label: "Referral Details" },
        ]}
        title="Referral Details"
        description={"Viewing Referral Details"}
        actions={
          // One equal-width column, like the PatientDocuments buttons it holds.
          <div className="flex w-full flex-col gap-2 sm:w-auto">
            <ReferralPdfLink
              dental={referral.dentalId != null}
              referralId={referral.dentalId ?? referral.id}
              size="medium"
            />
            <PatientDocuments patientId={referral.patientId} showTakePhoto />
          </div>
        }
      />

      <div className="mb-4 divide-y divide-slate-300 overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm">
        <AccordionSection title="Patient Details" defaultOpen>
          <ReferralOverviewSection referral={{ ...referral, patientCode }} />
        </AccordionSection>
        <AccordionSection title="Referral Booth">
          <ReferralBoothSection key={referral.id} referral={referral} />
        </AccordionSection>
        <AccordionSection title="Referral Party">
          <ReferralPartySection key={referral.id} referral={referral} />
        </AccordionSection>
        <AccordionSection title="Money">
          <ReferralMoneySection key={referral.id} referral={referral} />
        </AccordionSection>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <dl className="divide-y divide-slate-100 px-6">
          {referral.dentalId != null && (
            <>
              <DetailRow label="Dental Reason and Priority">
                {referral.referralSummary || "—"}
              </DetailRow>
              <DetailRow label="Recommended Facility">
                {referral.recommendedFacility || "—"}
              </DetailRow>
            </>
          )}
          <DetailRow label="Referral Status">
            <div className="max-w-xs">
              <ReferralStateDropdown
                referralId={referral.id}
                referralState={referral.referralState}
              />
            </div>
          </DetailRow>
          <DetailRow label="Bus Run">
            <div className="max-w-xs">
              <ReferralRunDropdown
                referralId={referral.id}
                referralRunId={referral.referralRunId}
              />
            </div>
          </DetailRow>
          <DetailRow label="Referral Date">
            {formatVisitDate(referral.createdAt)}
          </DetailRow>
          <DetailRow label="Consultation">
            <Link
              href={
                referral.dentalId != null
                  ? paths.dentalDetail(referral.patientId)
                  : paths.consultsDetail(referral.patientId)
              }
              className="inline-flex items-center gap-2 rounded-lg border border-indigo-600 px-3 py-2 text-sm text-indigo-600 transition hover:bg-indigo-50"
            >
              <HiOutlineEye className="h-5 w-5" />
              {referral.dentalId != null
                ? "Dental consultation"
                : "Go to patient’s consults"}
            </Link>
          </DetailRow>
        </dl>
      </div>
    </div>
  );
}

ReferralDetailsPage.getLayout = (page: ReactNode) =>
  withDefaultLayout(<ReferralsLayout>{page}</ReferralsLayout>);

export default ReferralDetailsPage;
