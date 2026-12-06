import { useRouter } from "next/router";
import { EyesightForm } from "@/components/vision/EyesightForm";
import {
  VisitPlaceholder,
  VisitScopedPatientPage,
} from "@/components/visits/VisitScopedPatientPage";
import { paths } from "@/utils/paths";

function UpdateVisionPage() {
  const router = useRouter();
  const { patientId } = router.query;

  return (
    <VisitScopedPatientPage
      patientId={Number(patientId)}
      station={{ name: "Vision", href: paths.vision() }}
      autoSelect="single"
      emptyVisitsMessage="No visits found for this patient. Please create a visit first to update glasses prescription."
    >
      {(_patient, selectedVisit) =>
        selectedVisit ? (
          <EyesightForm key={selectedVisit.id} visitId={selectedVisit.id} />
        ) : (
          <VisitPlaceholder message="Choose a visit to record vision." />
        )
      }
    </VisitScopedPatientPage>
  );
}

export default UpdateVisionPage;
