import { useRouter } from "next/router";
import { FormProvider, useForm } from "react-hook-form";
import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import PatientTopMenuLayout from "@/components/layouts/PatientTopMenuLayout";
import Breadcrumbs from "@/components/Breadcrumbs";
import { PatientPageHeading } from "@/components/patient/PatientPageHeading";
import { EyesightForm } from "@/components/vision/EyesightForm";
import { EyesightFormValues } from "@/types/eyesight";
import { formatPatientNameWithId } from "@/lib/utils/patient";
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
      header={(patient) => {
        const patientLabel = formatPatientNameWithId(patient.id, patient.name);

        return (
          <>
            <Breadcrumbs
              items={[
                { label: "Home", href: "/" },
                { label: "Vision", href: "/vision" },
                { label: `Update Vision — ${patientLabel}` },
              ]}
            />

            <PatientPageHeading
              pictureUrl={patient.patientImageUrl}
              patientName={patient.name}
              title={`Update Vision — ${patientLabel}`}
            />
          </>
        );
      }}
    >
      {(_patient, selectedVisit) =>
        selectedVisit ? (
          <div className="p-6">
            <VisionForm key={selectedVisit.id} visitId={selectedVisit.id} />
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

function VisionForm({ visitId }: { visitId: number }) {
  // "onTouched": validate acuity/pinhole fields after first blur, then live on
  // every change. Intended behavior is that errors surface before Save and
  // clear once input is valid.
  const methods = useForm<EyesightFormValues>({ mode: "onTouched" });

  return (
    <FormProvider {...methods}>
      <EyesightForm visitId={visitId} />
    </FormProvider>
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
