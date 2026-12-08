import { useRouter } from "next/router";
import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import Breadcrumbs from "@/components/Breadcrumbs";
import PatientTopMenuLayout from "@/components/layouts/PatientTopMenuLayout";
import { EditPatientDetailsButton } from "@/components/patient/EditPatientDetailsButton";
import { PatientPageHeading } from "@/components/patient/PatientPageHeading";
import {
  VisitPlaceholder,
  VisitScopedPatientPage,
} from "@/components/visits/VisitScopedPatientPage";
import { VitalsForm } from "@/components/vitals/VitalsForm";
import { formatPatientNameWithId } from "@/lib/utils/patient";

export default function PatientVitalsPage() {
  const router = useRouter();
  const { id } = router.query;

  return (
    <VisitScopedPatientPage
      patientId={Number(id)}
      autoSelect="single"
      emptyVisitsMessage="No visits found for patient."
      header={(patient) => {
        const patientLabel = formatPatientNameWithId(patient.id, patient.name);

        return (
          <>
            <Breadcrumbs
              items={[
                { label: "Home", href: "/" },
                { label: "Vitals", href: "/vitals" },
                { label: `Vitals for — ${patientLabel}` },
              ]}
            />

            <PatientPageHeading
              pictureUrl={patient.patientImageUrl}
              patientName={patient.name}
              title={`Patient Vitals — ${patientLabel}`}
              actions={<EditPatientDetailsButton patient={patient} />}
            />
          </>
        );
      }}
    >
      {(patient, selectedVisit) =>
        selectedVisit ? (
          <div className="p-6">
            <VitalsForm
              key={selectedVisit.id}
              visitId={selectedVisit.id}
              visitDate={selectedVisit.date}
              patient={patient}
            />
          </div>
        ) : (
          <div className="p-6">
            <VisitPlaceholder message="Please choose a visit to view vitals." />
          </div>
        )
      }
    </VisitScopedPatientPage>
  );
}

PatientVitalsPage.getLayout = (page: React.ReactNode) =>
  withDefaultLayout(
    <PatientTopMenuLayout getPatientLink={(id) => `/vitals/${id}`}>
      {page}
    </PatientTopMenuLayout>,
  );
