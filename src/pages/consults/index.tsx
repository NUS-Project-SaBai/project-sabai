import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import PatientTopMenuLayout from "@/components/layouts/PatientTopMenuLayout";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import PatientRosterList from "@/components/patient/PatientRosterList";
import { Button } from "@/components/interactive/Button/Button";
import { useRouter } from "next/router";
import { HiOutlinePencilSquare } from "react-icons/hi2";
import { paths } from "@/utils/paths";

function ConsultsPage() {
  const router = useRouter();

  return (
    <div className="min-h-dvh flex-1 p-4 sm:p-6 lg:p-8">
      <PageTitle title="Consults" />
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: paths.home() },
          { label: "Consults" },
        ]}
        title="Consults"
        description="Select a patient to record a consultation."
      />
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <PatientRosterList
          emptyMessage="No patients found. Add patients to record consults."
          action={(patient) => (
            <Button
              title="Start Consult"
              icon={<HiOutlinePencilSquare className="h-5 w-5" />}
              colour="emerald"
              onClick={() => router.push(paths.consultsDetail(patient.id))}
            />
          )}
        />
      </div>
    </div>
  );
}

ConsultsPage.getLayout = (page: React.ReactNode) =>
  withDefaultLayout(
    <PatientTopMenuLayout getPatientLink={(id) => `/consults/${id}`}>
      {page}
    </PatientTopMenuLayout>,
  );

export default ConsultsPage;
