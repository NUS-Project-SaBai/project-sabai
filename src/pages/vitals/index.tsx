import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import PatientTopMenuLayout from "@/components/layouts/PatientTopMenuLayout";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import PatientRosterList from "@/components/patient/PatientRosterList";
import { ButtonLink } from "@/components/interactive/Button/ButtonLink";
import { CiMedicalClipboard } from "react-icons/ci";
import { paths } from "@/utils/paths";

export default function VitalsPage() {

  return (
    <div className="min-h-dvh flex-1 p-4 sm:p-6 lg:p-8">
      <PageTitle title="Vitals" />
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: paths.home() },
          { label: "Vitals" },
        ]}
        title="Vitals"
        description="Manage patient vital signs here."
      />
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <PatientRosterList
          emptyMessage="No patients found. Seed the database or add a new record."
          action={(patient) => (
            <ButtonLink href={paths.vitalsDetail(patient.id)}>
              <CiMedicalClipboard aria-hidden />
              Vitals
            </ButtonLink>
          )}
        />
      </div>
    </div>
  );
}

VitalsPage.getLayout = (page: React.ReactNode) =>
  withDefaultLayout(
    <PatientTopMenuLayout getPatientLink={(id) => `/vitals/${id}`}>
      {page}
    </PatientTopMenuLayout>,
  );
