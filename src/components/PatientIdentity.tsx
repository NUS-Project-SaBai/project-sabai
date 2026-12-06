import { PatientCode } from "@/components/PatientCode";
import { PatientPhoto } from "@/components/PatientPhoto";

/** Photo, name and village-coded ID: how a patient appears in lists. */
export function PatientIdentity({
  patient,
}: {
  patient: {
    id: number;
    name: string;
    villageCode: string | null;
    villageColorHex: string | null;
    patientImageUrl: string | null;
  };
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <PatientPhoto pictureUrl={patient.patientImageUrl} />
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">
          {patient.name}
        </p>
        <PatientCode
          villageCode={patient.villageCode}
          villageColorHex={patient.villageColorHex}
          id={patient.id}
          className="text-xs text-muted-foreground tabular-nums"
        />
      </div>
    </div>
  );
}
