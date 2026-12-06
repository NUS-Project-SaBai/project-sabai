import Link from "next/link";
import { ScanFace } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { AppPanel } from "@/components/app/AppPanel";
import QueryStateView from "@/components/interactive/QueryStateView";
import PatientRosterList from "@/components/patient/PatientRosterList";
import { Button } from "@/components/ui/button";
import { useNow } from "@/lib/hooks/useNow";
import { isRecentVisit, RECENT_VISIT_HOURS } from "@/lib/utils/visit";
import { trpc } from "@/utils/trpc";
import { paths } from "@/utils/paths";

const getRowHref = (patient: { id: number }) => paths.patientDetail(patient.id);

/** Every patient, latest visit first; a row opens the patient record. */
function PatientsBasePage() {
  const query = trpc.patientsRouter.listWithLatestVisit.useQuery();
  const patients = query.data;
  const now = useNow();
  const recentCount = patients?.filter((patient) =>
    isRecentVisit(patient.lastVisitDate, now),
  ).length;

  return (
    <div className="flex flex-col gap-3">
      <PageTitle title="Patients" />
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: paths.home() },
          { label: "Patients" },
        ]}
        title="Patients"
        className="mb-0"
        actions={
          <Button asChild variant="outline">
            <Link href={paths.scanFace()}>
              <ScanFace aria-hidden />
              Register / start visit
            </Link>
          </Button>
        }
      />
      <AppPanel
        title="All patients"
        description={
          // Only for a loaded list: a failed load is not "0 patients".
          patients
            ? `${patients.length} patients, ${recentCount} seen in the last ${RECENT_VISIT_HOURS} h. Latest visit first.`
            : undefined
        }
        flush
      >
        <QueryStateView
          query={{
            data: patients,
            isError: Boolean(query.isError),
            error: query.error,
          }}
          emptyMessage="No patients yet. Register the first one from Scan face."
          loadingMessage="Loading patients…"
          errorMessage="Patients could not be loaded. Check the connection and try again."
          onRetry={() => void query.refetch()}
        >
          {(rows) => (
            <PatientRosterList
              patients={rows}
              emptyMessage="No patients yet."
              getRowHref={getRowHref}
              rowLinkLabel="Open record:"
            />
          )}
        </QueryStateView>
      </AppPanel>
    </div>
  );
}

export default PatientsBasePage;
