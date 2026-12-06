import Link from "next/link";
import { cn } from "cn";
import { calculateAge, genderInitial } from "@/lib/utils/patient";
import { PatientPhoto } from "@/components/PatientPhoto";
import { PatientCode } from "@/components/PatientCode";
import { AllergyFlag } from "@/components/patient/AllergyFlag";
import { PatientsRouterListWithLatestVisitItem } from "@/utils/trpc-types";
import { paths } from "@/utils/paths";

interface PatientSearchResultItemProps {
  patient: PatientsRouterListWithLatestVisitItem;
  onSelect: () => void;
  linkPath?: string;
  active?: boolean;
}

export default function PatientSearchResultItem({
  patient,
  onSelect,
  linkPath = paths.patientDetail(patient.id),
  active = false,
}: PatientSearchResultItemProps) {
  return (
    <Link
      href={linkPath}
      onClick={onSelect}
      aria-current={active ? "true" : undefined}
      className={cn(
        "flex items-center gap-3 px-3 py-1.5 text-sm hover:bg-accent touch:py-2",
        active && "bg-accent",
      )}
    >
      <PatientPhoto pictureUrl={patient.patientImageUrl} size={32} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate font-semibold">{patient.name}</span>
          <AllergyFlag allergy={patient.drugAllergy} className="max-w-[45%]" />
        </span>
        <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <PatientCode
            villageCode={patient.villageCode}
            villageColorHex={patient.villageColorHex}
            id={patient.id}
          />
          <span>
            {calculateAge(patient.dateOfBirth)} y{" "}
            {genderInitial(patient.gender)}
          </span>
          {patient.identificationNumber ? (
            <span>{patient.identificationNumber}</span>
          ) : null}
        </span>
      </div>
    </Link>
  );
}
