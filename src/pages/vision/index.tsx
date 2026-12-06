import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import PatientTopMenuLayout from "@/components/layouts/PatientTopMenuLayout";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import PatientRosterList from "@/components/patient/PatientRosterList";
import { ButtonLink } from "@/components/interactive/Button/ButtonLink";
import { HiOutlinePencilSquare } from "react-icons/hi2";
import { paths } from "@/utils/paths";

function VisionPage() {

  return (
    <div className="min-h-dvh flex-1 p-4 sm:p-6 lg:p-8">
      <PageTitle title="Vision" />
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: paths.home() },
          { label: "Vision" },
        ]}
        title="Vision"
        description="Manage vision prescriptions and eye care records for all patients."
      />
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <PatientRosterList
          emptyMessage="No patients found. Add patients to manage their vision records."
          action={(patient) => (
            <ButtonLink href={paths.visionUpdateVision(patient.id)}>
              <HiOutlinePencilSquare aria-hidden />
              Update Vision
            </ButtonLink>
          )}
        />
      </div>
    </div>
  );
}

VisionPage.getLayout = (page: React.ReactNode) =>
  withDefaultLayout(
    <PatientTopMenuLayout
      getPatientLink={(id) => `/vision/update-vision/${id}`}
    >
      {page}
    </PatientTopMenuLayout>,
  );

export default VisionPage;
