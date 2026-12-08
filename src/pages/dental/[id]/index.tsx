import { useRouter } from "next/router";
import Breadcrumbs from "@/components/Breadcrumbs";
import { DentalConsultationForm } from "@/components/dental/DentalConsultationForm";
import PatientTopMenuLayout from "@/components/layouts/PatientTopMenuLayout";
import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import { formatPatientNameWithId } from "@/lib/utils/patient";
import { VisitScopedPatientPage } from "@/components/visits/VisitScopedPatientPage";

export default function PatientDentalPage() {
  const router = useRouter();
  const { id } = router.query;

  return (
    <VisitScopedPatientPage
      key={String(id)}
      patientId={Number(id)}
      autoSelect="first"
      emptyVisitsMessage="No visits found for this patient. Please create a visit first."
      header={(patient) => (
        <>
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Dental", href: "/dental" },
              {
                label: `Dental - ${formatPatientNameWithId(patient.id, patient.name)}`,
              },
            ]}
          />
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-slate-900">
              Patient Dental -{" "}
              {formatPatientNameWithId(patient.id, patient.name)}
            </h1>
          </div>
        </>
      )}
    >
      {(patient, selectedVisit) =>
        selectedVisit ? (
          <div className="p-6">
            <DentalConsultationForm
              key={selectedVisit.id}
              visitId={selectedVisit.id}
              patientId={patient.id}
            />
          </div>
        ) : null
      }
    </VisitScopedPatientPage>
  );
}

PatientDentalPage.getLayout = (page: React.ReactNode) =>
  withDefaultLayout(
    <PatientTopMenuLayout getPatientLink={(id) => `/dental/${id}`}>
      {page}
    </PatientTopMenuLayout>,
  );
