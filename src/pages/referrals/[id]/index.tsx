import { useRouter } from "next/router";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { AppPanel } from "@/components/app/AppPanel";
import QueryStateView, {
  StaleDataNotice,
} from "@/components/interactive/QueryStateView";
import { queryView } from "@/lib/machines/queryView";
import { PatientBanner } from "@/components/patient/PatientBanner";
import { PatientCode } from "@/components/PatientCode";
import { PatientPhoto } from "@/components/PatientPhoto";
import PatientDocuments from "@/components/patient-documents/PatientDocuments";
import { ReferralOverviewSection } from "@/components/referrals/ReferralOverviewSection";
import { ReferralBoothSection } from "@/components/referrals/ReferralBoothSection";
import { ReferralPartySection } from "@/components/referrals/ReferralPartySection";
import { ReferralMoneySection } from "@/components/referrals/ReferralMoneySection";
import { trpc } from "@/utils/trpc";
import { paths } from "@/utils/paths";

const BREADCRUMBS = [
  { label: "Home", href: paths.home() },
  { label: "Referrals", href: paths.referrals() },
];

/** Same footprint as the banner while the patient loads, so nothing shifts. */
function BannerPlaceholder({
  referral,
}: {
  referral: {
    patientId: number;
    patientName: string;
    patientImageUrl: string | null;
    villageCode: string | null;
    villageColorHex: string | null;
  };
}) {
  return (
    <section
      aria-label="Patient"
      className="mb-3 flex items-center gap-3 border border-band-border bg-banner px-3 py-2"
    >
      <PatientPhoto
        pictureUrl={referral.patientImageUrl}
        size={48}
        zoomable
        name={referral.patientName}
      />
      <div className="min-w-0">
        <p className="text-base leading-snug font-bold break-words sm:text-lg">
          {referral.patientName}
        </p>
        <PatientCode
          villageCode={referral.villageCode}
          villageColorHex={referral.villageColorHex}
          id={referral.patientId}
          className="text-xs font-semibold touch:text-sm"
        />
      </div>
    </section>
  );
}

function ReferralDetailsPage() {
  const router = useRouter();
  const referralId = Number(router.query.id);

  const referralQuery = trpc.referralRouter.getById.useQuery(
    { id: referralId },
    { enabled: router.isReady && Number.isInteger(referralId) },
  );
  // A failed background refresh keeps the loaded referral (and any edits in
  // its forms) on screen, with a notice, instead of replacing it.
  const view = queryView(referralQuery);
  const referral = view.status === "ready" ? view.data : undefined;
  // The referral carries only a few patient fields; the banner (allergies,
  // sex, ID number) needs the full record.
  const patientQuery = trpc.patientsRouter.getById.useQuery(
    { id: referral?.patientId ?? 0 },
    { enabled: !!referral },
  );
  const patient = patientQuery.data;

  if (!referral) {
    return (
      <div className="flex flex-col">
        <PageTitle title="Referral" />
        <PageHeader
          breadcrumbs={[...BREADCRUMBS, { label: "Referral" }]}
          title="Referral"
          hideTitle
        />
        <AppPanel flush>
          <QueryStateView
            query={referralQuery}
            emptyMessage="Referral not found"
            loadingMessage="Loading referral..."
            errorMessage="The referral could not be loaded."
            onRetry={() => void referralQuery.refetch()}
          >
            {() => null}
          </QueryStateView>
        </AppPanel>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <PageTitle title={`Referral: ${referral.patientName}`} />
      <PageHeader
        breadcrumbs={[...BREADCRUMBS, { label: referral.patientName }]}
        title={`Referral for ${referral.patientName}`}
        hideTitle
        className="mb-2"
      />
      {view.status === "ready" && view.refreshError !== undefined ? (
        <StaleDataNotice onRetry={() => void referralQuery.refetch()} />
      ) : null}
      {patient ? (
        <PatientBanner
          patient={patient}
          villageCode={referral.villageCode}
          linkToRecord
        />
      ) : (
        <BannerPlaceholder referral={referral} />
      )}

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
        {/* Summary first on phones (status is what people come to change);
            a side rail on laptops. */}
        <aside
          aria-label="Referral summary"
          className="flex flex-col gap-3 lg:sticky lg:top-[calc(var(--app-header-h)+0.75rem)] lg:order-2"
        >
          <AppPanel title="Referral" flush>
            <ReferralOverviewSection referral={referral} />
          </AppPanel>
          <AppPanel title="Documents">
            <PatientDocuments patientId={referral.patientId} showTakePhoto />
          </AppPanel>
        </aside>

        <div className="flex min-w-0 flex-col gap-3 lg:order-1">
          <AppPanel title="Referral booth">
            <ReferralBoothSection key={referral.id} referral={referral} />
          </AppPanel>
          <AppPanel title="Referral party">
            <ReferralPartySection key={referral.id} referral={referral} />
          </AppPanel>
          <AppPanel title="Money" collapsible collapseKey="referral-money">
            <ReferralMoneySection key={referral.id} referral={referral} />
          </AppPanel>
        </div>
      </div>
    </div>
  );
}

export default ReferralDetailsPage;
