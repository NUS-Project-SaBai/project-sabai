import Link from "next/link";
import { ScanFace } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { AppPanel } from "@/components/app/AppPanel";
import QueryStateView from "@/components/interactive/QueryStateView";
import PatientRosterList from "@/components/patient/PatientRosterList";
import { Button } from "@/components/ui/button";
import { isRecentVisit } from "@/lib/utils/visit";
import { trpc } from "@/utils/trpc";
import { paths } from "@/utils/paths";

const getRowHref = (patient: { id: number }) => paths.patientDetail(patient.id);

/** Every patient, latest visit first; a row opens the patient record. */
function PatientsBasePage() {
  const {
    data: patients = [],
    isLoading,
    isError,
    refetch,
  } = trpc.patientsRouter.listWithLatestVisit.useQuery();
  const recentCount = patients.filter((patient) =>
    isRecentVisit(patient.lastVisitDate),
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
          isLoading
            ? undefined
            : `${patients.length} patients, ${recentCount} seen in the last 12 h. Latest visit first.`
        }
        flush
      >
        <QueryStateView
          isLoading={isLoading}
          isError={isError}
          isEmpty={patients.length === 0}
          emptyMessage="No patients yet. Register the first one from Scan face."
          onRetry={refetch}
        >
          <PatientRosterList
            patients={patients}
            emptyMessage="No patients yet."
            getRowHref={getRowHref}
            rowLinkLabel="Open record:"
          />
        </QueryStateView>
      </AppPanel>
    </div>
  );
}

export default PatientsBasePage;
