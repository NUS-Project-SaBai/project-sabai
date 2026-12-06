import { useEffect, useState, type ReactNode } from "react";
import { rememberPatient } from "@/hooks/useRecentPatients";
import { useRouter } from "next/router";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StaleDataNotice } from "@/components/interactive/QueryStateView";
import { queryView } from "@/lib/machines/queryView";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PatientBanner } from "@/components/patient/PatientBanner";
import { EditPatientDetailsButton } from "@/components/patient/EditPatientDetailsButton";
import { formatVisitDate } from "@/lib/utils/visit";
import { trpc, type RouterOutput } from "@/utils/trpc";
import { paths } from "@/utils/paths";

export type VisitScopedPatient = NonNullable<
  RouterOutput["patientsRouter"]["getById"]
>;
export type VisitScopedVisit =
  RouterOutput["visitsRouter"]["getByPatientId"][number];

export interface VisitScopedPatientPageProps {
  patientId: number;
  /** The station, e.g. "Vitals", and its worklist for the breadcrumbs. */
  station: { name: string; href: string };
  /**
   * `"single"` selects the visit only when there is exactly one; `"first"`
   * selects the newest visit unless a still-existing visit is already chosen.
   */
  autoSelect: "single" | "first";
  /** Receives `null` while no visit is selected. */
  children: (
    patient: VisitScopedPatient,
    selectedVisit: VisitScopedVisit | null,
  ) => ReactNode;
  emptyVisitsMessage: string;
  /** Extra buttons for the patient banner (Edit details is always there). */
  actions?: (patient: VisitScopedPatient) => ReactNode;
  /**
   * Asked before switching to another visit, e.g. to keep an unsaved form:
   * return `false` to stay on the current visit.
   */
  confirmVisitChange?: () => boolean;
}

function LoadingState() {
  return (
    <div
      role="status"
      aria-label="Loading patient and visits..."
      className="flex flex-col gap-2"
    >
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 border border-destructive/40 bg-destructive/5 p-4 text-sm font-semibold text-destructive"
    >
      {message}
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw aria-hidden />
          Try again
        </Button>
      ) : null}
    </div>
  );
}

/**
 * The frame of the consult, dental, vitals and vision screens: breadcrumbs,
 * the patient banner (with the drug allergy band), and a one-line visit
 * picker above the station's form.
 */
export function VisitScopedPatientPage(props: VisitScopedPatientPageProps) {
  const router = useRouter();

  // Don't query with the placeholder id from before the router is ready.
  if (!router.isReady) return <LoadingState />;

  return <VisitScopedPatientPageContent {...props} />;
}

function VisitScopedPatientPageContent({
  patientId,
  station,
  autoSelect,
  children,
  emptyVisitsMessage,
  actions,
  confirmVisitChange,
}: VisitScopedPatientPageProps) {
  // The user's pick for this patient, while that visit still exists;
  // otherwise the default. Another patient starts from the default again.
  const [chosen, setChosen] = useState<{
    patientId: number;
    visitValue: string;
  } | null>(null);

  const patientQuery = trpc.patientsRouter.getById.useQuery(
    { id: patientId },
    { enabled: !!patientId },
  );
  const visitsQuery = trpc.visitsRouter.getByPatientId.useQuery(
    { patientId },
    { enabled: !!patientId },
  );

  // Loaded data stays on screen when a background refetch fails, so an
  // unsaved form below is never replaced by an error.
  const patientView = queryView(patientQuery, (data) => data === null);
  const visitsView = queryView(visitsQuery);
  const visits = visitsView.status === "ready" ? visitsView.data : undefined;
  const chosenVisitValue =
    chosen?.patientId === patientId ? chosen.visitValue : null;
  const defaultVisitValue =
    autoSelect === "single"
      ? visits?.length === 1
        ? visits[0].id.toString()
        : ""
      : (visits?.[0]?.id.toString() ?? "");
  const selectedVisitValue =
    chosenVisitValue !== null &&
    visits?.some((visit) => visit.id.toString() === chosenVisitValue)
      ? chosenVisitValue
      : defaultVisitValue;

  const foundId = patientQuery.data?.id;
  useEffect(() => {
    // Listed under "Recent patients" in the search.
    if (foundId) rememberPatient(foundId);
  }, [foundId]);

  const retry = () => {
    void patientQuery.refetch();
    void visitsQuery.refetch();
  };

  // A malformed id never loads (the queries stay disabled).
  if (!patientId) return <ErrorState message="Patient not found" />;
  if (patientView.status === "error" || visitsView.status === "error") {
    return (
      <ErrorState
        message="Unable to load patient and visits. Please try again."
        onRetry={retry}
      />
    );
  }
  if (patientView.status === "pending" || visitsView.status === "pending") {
    return <LoadingState />;
  }
  const patient = patientView.status === "ready" ? patientView.data : null;
  if (!patient) return <ErrorState message="Patient not found" />;
  const refreshFailed =
    patientView.refreshError !== undefined ||
    visitsView.refreshError !== undefined;

  const selectedVisit =
    visits?.find((visit) => visit.id.toString() === selectedVisitValue) ?? null;
  const hasVisits = !!visits && visits.length > 0;

  const chooseVisit = (visitValue: string) => {
    if (visitValue === selectedVisitValue) return;
    if (confirmVisitChange && !confirmVisitChange()) return;
    setChosen({ patientId, visitValue });
  };

  return (
    <div className="flex flex-col">
      {refreshFailed ? (
        <div className="mb-2 border border-warning-border">
          <StaleDataNotice onRetry={retry} />
        </div>
      ) : null}
      {/* No patient name in the tab title: it shows in history and on shared screens. */}
      <PageTitle title={station.name} />
      <PageHeader
        hideTitle
        title={`${station.name}: ${patient.name}`}
        className="mb-2"
        breadcrumbs={[
          { label: "Home", href: paths.home() },
          { label: station.name, href: station.href },
          { label: patient.name },
        ]}
      />
      <PatientBanner
        patient={patient}
        villageCode={visits?.[0]?.villageCode ?? null}
        linkToRecord
        actions={
          <>
            {actions?.(patient)}
            <EditPatientDetailsButton patient={patient} />
          </>
        }
      />

      {hasVisits ? (
        <div className="mb-3 flex items-center gap-x-3 border border-border bg-card px-3 py-1.5">
          <label
            htmlFor="visit-select"
            className="text-xs font-bold text-chrome touch:text-sm"
          >
            Visit
          </label>
          <Select value={selectedVisitValue} onValueChange={chooseVisit}>
            <SelectTrigger
              id="visit-select"
              aria-label="Choose visit"
              className="h-8 min-w-0 flex-1 sm:max-w-sm"
            >
              <SelectValue placeholder="Select a visit" />
            </SelectTrigger>
            <SelectContent>
              {visits.map((visit, index) => (
                <SelectItem key={visit.id} value={visit.id.toString()}>
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: visit.villageCodeColor }}
                  />
                  {formatVisitDate(visit.date)}
                  <span className="text-muted-foreground">
                    {visit.villageCodeName}
                    {index === 0 ? " · latest" : ""}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {visits.length > 1 ? (
            <span className="shrink-0 text-xs text-muted-foreground touch:text-sm">
              {visits.length} visits
            </span>
          ) : null}
        </div>
      ) : (
        <p className="mb-3 border border-warning-border bg-warning-subtle px-3 py-2 text-sm font-semibold text-warning">
          {emptyVisitsMessage}
        </p>
      )}

      {hasVisits && children(patient, selectedVisit)}
    </div>
  );
}

export function VisitPlaceholder({ message }: { message: string }) {
  return (
    <div className="border-2 border-dashed border-border py-12 text-center text-sm font-medium text-muted-foreground">
      {message}
    </div>
  );
}
