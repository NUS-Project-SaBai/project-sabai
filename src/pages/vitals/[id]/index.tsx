import { useRouter } from "next/router";
import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import Breadcrumbs from "@/components/Breadcrumbs";
import PatientTopMenuLayout from "@/components/layouts/PatientTopMenuLayout";
import { EditPatientDetailsButton } from "@/components/patient/EditPatientDetailsButton";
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
      header={(patient) => (
        <>
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Vitals", href: "/vitals" },
              {
                label: `Vitals for — ${formatPatientNameWithId(patient.id, patient.name)}`,
              },
            ]}
          />

          <div className="flex items-start justify-between gap-4 mb-8">
            <h1 className="text-3xl font-bold text-slate-900">
              Patient Vitals —{" "}
              {formatPatientNameWithId(patient.id, patient.name)}
            </h1>
            <EditPatientDetailsButton patient={patient} />
          </div>
        </>
      )}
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
