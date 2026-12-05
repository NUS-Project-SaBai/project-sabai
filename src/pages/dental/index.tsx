import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import PatientTopMenuLayout from "@/components/layouts/PatientTopMenuLayout";
import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import PatientRosterList from "@/components/patient/PatientRosterList";
import { Button } from "@/components/interactive/Button/Button";
import { useRouter } from "next/router";
import { HiOutlinePencilSquare } from "react-icons/hi2";
import { paths } from "@/utils/paths";

export default function DentalPage() {
  const router = useRouter();

  return (
    <div className="min-h-dvh flex-1 p-4 sm:p-6 lg:p-8">
      <PageTitle title="Dental" />
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: paths.home() },
          { label: "Dental" },
        ]}
        title="Dental"
        description="Manage dental patients here"
      />
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <PatientRosterList
          emptyMessage="No patients found."
          action={(patient) => (
            <Button
              title="Open Dental"
              icon={<HiOutlinePencilSquare className="h-5 w-5" />}
              colour="emerald"
              onClick={() => router.push(paths.dentalDetail(patient.id))}
            />
          )}
        />
      </div>
    </div>
  );
}

DentalPage.getLayout = (page: React.ReactNode) =>
  withDefaultLayout(
    <PatientTopMenuLayout getPatientLink={paths.dentalDetail}>
      {page}
    </PatientTopMenuLayout>,
  );
