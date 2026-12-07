import { useRouter } from "next/router";
import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import PatientTopMenuLayout from "@/components/layouts/PatientTopMenuLayout";
import Breadcrumbs from "@/components/Breadcrumbs";
import { EyesightForm } from "@/components/vision/EyesightForm";
import { formatPatientId } from "@/lib/utils/patient";
import {
  VisitPlaceholder,
  VisitScopedPatientPage,
} from "@/components/visits/VisitScopedPatientPage";

function UpdateVisionPage() {
  const router = useRouter();
  const { patientId } = router.query;

  return (
    <VisitScopedPatientPage
      patientId={Number(patientId)}
      autoSelect="single"
      emptyVisitsMessage="No visits found for this patient. Please create a visit first to update glasses prescription."
      header={(patient) => (
        <>
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Vision", href: "/vision" },
              { label: `Update Vision — ${patient.name}` },
            ]}
          />

          <div className="flex justify-between items-center mb-8">
            <div>
              <h1 className="text-3xl font-bold text-slate-900">
                Update Vision — {patient.name}
              </h1>
              <p className="mt-2 text-slate-600">
                Patient ID: {formatPatientId(patient.id)}
              </p>
            </div>
          </div>
        </>
      )}
    >
      {(_patient, selectedVisit) =>
        selectedVisit ? (
          <div className="p-6">
            <EyesightForm key={selectedVisit.id} visitId={selectedVisit.id} />
          </div>
        ) : (
          <div className="p-6">
            <VisitPlaceholder message="Please choose a visit to view vision data." />
          </div>
        )
      }
    </VisitScopedPatientPage>
  );
}

UpdateVisionPage.getLayout = (page: React.ReactNode) =>
  withDefaultLayout(
    <PatientTopMenuLayout
      getPatientLink={(id) => `/vision/update-vision/${id}`}
    >
      {page}
    </PatientTopMenuLayout>,
  );

export default UpdateVisionPage;
