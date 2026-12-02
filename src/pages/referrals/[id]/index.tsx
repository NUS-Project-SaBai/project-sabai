import { ReactNode } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import { HiOutlineEye } from "react-icons/hi2";
import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import PageHeader from "@/components/PageHeader";
import LoadingSpinner from "@/components/LoadingSpinner";
import { AccordionSection } from "@/components/interactive/Accordion";
import { DetailRow } from "@/components/referrals/DetailRow";
import { ReferralOverviewSection } from "@/components/referrals/ReferralOverviewSection";
import { ReferralBoothSection } from "@/components/referrals/ReferralBoothSection";
import { ReferralPartySection } from "@/components/referrals/ReferralPartySection";
import { ReferralMoneySection } from "@/components/referrals/ReferralMoneySection";
import { ReferralStateDropdown } from "@/components/referrals/ReferralStateDropdown";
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
  } = trpc.referralRouter.getById.useQuery(
    { id: referralId },
    { enabled: router.isReady && Number.isInteger(referralId) },
  );

  if (!router.isReady || isLoading) {
    return <LoadingSpinner message="Loading referral..." className="p-12" />;
  }

  if (isError) {
    return (
      <div className="p-8 text-center font-semibold text-red-500">
        An error has occurred!
      </div>
    );
  }

  if (!referral) {
    return (
      <div className="p-8 text-center font-semibold text-red-500">
        Referral not found
      </div>
    );
  }

  const patientCode = formatPatientCode(
    referral.villageCode,
    referral.patientId,
  );

  return (
    <div className="min-h-screen flex-1 p-4 sm:p-6">
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Referrals", href: paths.referrals() },
          { label: "Referral Details" },
        ]}
        title="Referral Details"
        description={"Viewing Referral Details"}
        actions={
          <PatientDocuments patientId={referral.patientId} showTakePhoto />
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
              href={paths.consultsDetail(referral.patientId)}
              className="inline-flex items-center gap-2 rounded-lg border border-indigo-600 px-3 py-2 text-sm text-indigo-600 transition hover:bg-indigo-50"
            >
              <HiOutlineEye className="h-5 w-5" />
              Go to patient&apos;s consults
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
