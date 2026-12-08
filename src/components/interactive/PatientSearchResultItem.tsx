import Link from "next/link";
import { calculateAge, formatPatientNameWithId } from "@/lib/utils/patient";
import { PatientPhoto } from "@/components/PatientPhoto";
import { PatientCode } from "@/components/PatientCode";
import { PatientsRouterListWithLatestVisitItem } from "@/utils/trpc-types";
import { paths } from "@/utils/paths";

interface PatientSearchResultItemProps {
  patient: PatientsRouterListWithLatestVisitItem;
  onSelect: () => void;
  linkPath?: string;
}

export default function PatientSearchResultItem({
  patient,
  onSelect,
  linkPath = paths.patientDetail(patient.id),
}: PatientSearchResultItemProps) {
  return (
    <Link
      href={linkPath}
      onClick={onSelect}
      className="flex items-center gap-3 text-sm text-neutral-700 px-2 py-2 rounded bg-white border border-neutral-100 hover:bg-neutral-75"
    >
      <PatientPhoto
        pictureUrl={patient.patientImageUrl}
        height={40}
        width={40}
        className="rounded-lg border border-slate-200"
      />
      <div className="flex min-w-0 flex-col">
        <span className="font-medium truncate">
          {formatPatientNameWithId(patient.id, patient.name)}
        </span>
        <span className="flex items-center gap-1 text-xs text-neutral-700">
          ID:
          <PatientCode
            villageCode={patient.villageCode}
            villageColorHex={patient.villageColorHex}
            id={patient.id}
          />
          • {calculateAge(patient.dateOfBirth)} yrs • {patient.gender}
        </span>
      </div>
    </Link>
  );
}
