import { useRouter } from "next/router";
import {
  VisitPlaceholder,
  VisitScopedPatientPage,
} from "@/components/visits/VisitScopedPatientPage";
import { VitalsForm } from "@/components/vitals/VitalsForm";
import { paths } from "@/utils/paths";

export default function PatientVitalsPage() {
  const router = useRouter();
  const { id } = router.query;

  return (
    <VisitScopedPatientPage
      patientId={Number(id)}
      station={{ name: "Vitals", href: paths.vitals() }}
      autoSelect="single"
      emptyVisitsMessage="No visits found for patient."
    >
      {(patient, selectedVisit) =>
        selectedVisit ? (
          <VitalsForm
            key={selectedVisit.id}
            visitId={selectedVisit.id}
            visitDate={selectedVisit.date}
            patient={patient}
          />
        ) : (
          <VisitPlaceholder message="Choose a visit to record vitals." />
        )
      }
    </VisitScopedPatientPage>
  );
}
