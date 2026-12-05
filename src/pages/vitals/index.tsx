import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import PatientTopMenuLayout from "@/components/layouts/PatientTopMenuLayout";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import PatientRosterList from "@/components/patient/PatientRosterList";
import { Button } from "@/components/interactive/Button/Button";
import { useRouter } from "next/router";
import { CiMedicalClipboard } from "react-icons/ci";
import { paths } from "@/utils/paths";

export default function VitalsPage() {
  const router = useRouter();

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
            <Button
              title="Vitals"
              icon={<CiMedicalClipboard className="h-6 w-6" />}
              colour="emerald"
              onClick={() => router.push(paths.vitalsDetail(patient.id))}
            />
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
