import { useRouter } from "next/router";
import Breadcrumbs from "@/components/Breadcrumbs";
import { DentalConsultationForm } from "@/components/dental/DentalConsultationForm";
import PatientTopMenuLayout from "@/components/layouts/PatientTopMenuLayout";
import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import { PatientPageHeading } from "@/components/patient/PatientPageHeading";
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
      header={(patient) => {
        const patientLabel = formatPatientNameWithId(patient.id, patient.name);

        return (
          <>
            <Breadcrumbs
              items={[
                { label: "Home", href: "/" },
                { label: "Dental", href: "/dental" },
                { label: `Dental - ${patientLabel}` },
              ]}
            />
            <PatientPageHeading
              pictureUrl={patient.patientImageUrl}
              patientName={patient.name}
              title={`Patient Dental - ${patientLabel}`}
            />
          </>
        );
      }}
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
