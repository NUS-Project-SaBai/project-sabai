import { useRouter } from "next/router";
import { DentalConsultationForm } from "@/components/dental/DentalConsultationForm";
import { VisitScopedPatientPage } from "@/components/visits/VisitScopedPatientPage";
import { paths } from "@/utils/paths";

export default function PatientDentalPage() {
  const router = useRouter();
  const { id } = router.query;

  return (
    <VisitScopedPatientPage
      key={String(id)}
      patientId={Number(id)}
      station={{ name: "Dental", href: paths.dental() }}
      autoSelect="first"
      emptyVisitsMessage="No visits found for this patient. Please create a visit first."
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
