import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/router";
import { rememberPatient } from "@/hooks/useRecentPatients";
import {
  ChevronRight,
  RefreshCw,
  Eye,
  HeartPulse,
  Smile,
  Stethoscope,
} from "lucide-react";
import { formatDate } from "@/lib/utils/date";
import { formatVisitTime } from "@/lib/utils/visit";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { AppPanel } from "@/components/app/AppPanel";
import { PatientBanner } from "@/components/patient/PatientBanner";
import { EditPatientDetailsButton } from "@/components/patient/EditPatientDetailsButton";
import PatientDocuments from "@/components/patient-documents/PatientDocuments";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { StaleDataNotice } from "@/components/interactive/QueryStateView";
import {
  parsePatientId,
  patientRecordView,
} from "@/lib/machines/patientRecord";
import { queryView } from "@/lib/machines/queryView";
import { trpc } from "@/utils/trpc";
import { paths } from "@/utils/paths";

const stations = [
  { name: "Vitals", href: paths.vitalsDetail, icon: HeartPulse },
  { name: "Vision", href: paths.visionUpdateVision, icon: Eye },
  { name: "Consult", href: paths.consultsDetail, icon: Stethoscope },
  { name: "Dental", href: paths.dentalDetail, icon: Smile },
];

function PatientSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading patient"
      className="flex flex-col gap-2"
    >
      <PageTitle title="Patient" />
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-48 w-full" />
    </div>
  );
}

/** A page-level message for when there is no record to show. */
function RecordMessage({
  title,
  crumb,
  children,
}: {
  title: string;
  crumb: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <PageTitle title={title} />
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: paths.home() },
          { label: "Patients", href: paths.patient() },
          { label: crumb },
        ]}
        title={title}
      />
      <div className="border border-border bg-card p-4 text-sm text-muted-foreground">
        {children}
      </div>
    </div>
  );
}

/** The patient record: banner, the stations to send them to, and visits. */
export default function PatientPage() {
  const router = useRouter();
  const patientId = parsePatientId(router.query.id);

  const patientQuery = trpc.patientsRouter.getById.useQuery(
    { id: patientId ?? 0 },
    { enabled: patientId !== null },
  );

  const visitsQuery = trpc.visitsRouter.getByPatientId.useQuery(
    { patientId: patientId ?? 0 },
    { enabled: patientId !== null },
  );

  const view = patientRecordView(
    { isReady: router.isReady, id: router.query.id },
    {
      data: patientQuery.data,
      isError: Boolean(patientQuery.isError),
      error: patientQuery.error,
    },
  );
  const visitsView = queryView({
    data: visitsQuery.data,
    isError: Boolean(visitsQuery.isError),
    error: visitsQuery.error,
  });

  const foundId = view.kind === "found" ? view.id : undefined;
  useEffect(() => {
    // Listed under "Recent patients" in the search.
    if (foundId) rememberPatient(foundId);
  }, [foundId]);

  switch (view.kind) {
    case "routing":
    case "loading":
      return <PatientSkeleton />;
    case "invalidId":
      return (
        <RecordMessage title="Patient not found" crumb="Not found">
          &ldquo;{view.raw}&rdquo; is not a patient ID. Find the patient from
          the{" "}
          <Link href={paths.patient()} className="font-semibold underline">
            patient list
          </Link>{" "}
          or the search.
        </RecordMessage>
      );
    case "notFound":
      return (
        <RecordMessage title="Patient not found" crumb="Not found">
          No patient exists for ID: {view.id}
        </RecordMessage>
      );
    case "error":
      return (
        <RecordMessage title="Patient could not be loaded" crumb="Error">
          <p className="mb-3 text-destructive">
            The patient record could not be loaded. Check the connection and try
            again.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void patientQuery.refetch()}
          >
            <RefreshCw aria-hidden />
            Try again
          </Button>
        </RecordMessage>
      );
    case "found":
      break;
  }

  const patient = view.patient;
  const visits = visitsView.status === "ready" ? visitsView.data : undefined;

  return (
    <div className="flex flex-col">
      {view.refreshError !== undefined ? (
        <StaleDataNotice onRetry={() => void patientQuery.refetch()} />
      ) : null}
      <PageTitle title="Patient" />
      <PageHeader
        className="mb-2"
        breadcrumbs={[
          { label: "Home", href: paths.home() },
          { label: "Patients", href: paths.patient() },
          { label: patient.name },
        ]}
      />
      <PatientBanner
        patient={patient}
        villageCode={visits?.[0]?.villageCode ?? null}
        headingLevel="h1"
        actions={
          <>
            <PatientDocuments patientId={patient.id} />
            <EditPatientDetailsButton patient={patient} />
          </>
        }
      />

      <nav
        aria-label="Stations"
        className="mb-3 grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-4"
      >
        {stations.map((station) => (
          <Link
            key={station.name}
            href={station.href(patient.id)}
            className="group flex min-h-11 items-center gap-2 bg-card px-3 py-2 text-sm font-semibold hover:bg-accent hover:text-accent-foreground"
          >
            <station.icon
              aria-hidden
              className="size-4 text-muted-foreground group-hover:text-accent-foreground"
            />
            {station.name}
            <ChevronRight
              aria-hidden
              className="ml-auto size-4 text-muted-foreground"
            />
          </Link>
        ))}
      </nav>

      <AppPanel
        title="Visit history"
        description={
          visits
            ? `${visits.length} visit${visits.length === 1 ? "" : "s"}, latest first`
            : undefined
        }
        flush
      >
        {"refreshError" in visitsView &&
        visitsView.refreshError !== undefined ? (
          <StaleDataNotice onRetry={() => void visitsQuery.refetch()} />
        ) : null}
        {visitsView.status === "pending" ? (
          <p role="status" className="px-3 py-3 text-sm text-muted-foreground">
            Loading visits...
          </p>
        ) : visitsView.status === "error" ? (
          <p
            role="alert"
            className="flex flex-wrap items-center gap-2 px-3 py-3 text-sm text-destructive"
          >
            Visits could not be loaded.
            <button
              type="button"
              className="font-semibold underline"
              onClick={() => void visitsQuery.refetch()}
            >
              Try again
            </button>
          </p>
        ) : !visits ? (
          <p className="px-3 py-3 text-sm text-muted-foreground">
            No visits recorded for this patient.
          </p>
        ) : (
          <ol className="divide-y divide-border">
            {visits.map((visit, index) => (
              <li
                key={visit.id}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 px-3 py-1.5 text-sm even:bg-stripe"
              >
                <span className="w-16 font-semibold tabular-nums">
                  Visit #{visits.length - index}
                </span>
                <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: visit.villageCodeColor }}
                  />
                  <span className="truncate">{visit.villageCodeName}</span>
                </span>
                <span className="flex gap-2 tabular-nums">
                  <span>{formatDate(visit.date, { timeZone: null })}</span>
                  <span className="text-muted-foreground">
                    {formatVisitTime(visit.date)}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </AppPanel>
    </div>
  );
}
