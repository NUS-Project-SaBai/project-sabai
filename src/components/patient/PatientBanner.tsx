import type { ReactNode } from "react";
import Link from "next/link";
import { formatDate } from "@/lib/utils/date";
import { calculateAge, formatPatientCode } from "@/lib/utils/patient";
import { PatientPhoto } from "@/components/PatientPhoto";
import { AllergyFlag } from "@/components/patient/AllergyFlag";
import { paths } from "@/utils/paths";

export interface BannerPatient {
  id: number;
  name: string;
  gender: string;
  dateOfBirth: Date | string;
  identificationNumber: string | null;
  contactNo?: string | null;
  drugAllergy: string;
  hasPoorCard: boolean;
  hasBS2Card: boolean;
  hasSabaiCard: boolean;
  patientImageUrl: string | null;
}

/** The patient's card schemes as short names, e.g. ["POOR", "BS2"]. */
export function patientCards(patient: {
  hasPoorCard: boolean;
  hasBS2Card: boolean;
  hasSabaiCard: boolean;
}) {
  return [
    patient.hasPoorCard && "POOR",
    patient.hasBS2Card && "BS2",
    patient.hasSabaiCard && "Sabai",
  ].filter((card): card is string => Boolean(card));
}

/**
 * Who you are charting on, at the top of every patient screen: photo, name,
 * ID, age and sex, DOB, cards, and the drug allergy band underneath like a
 * red allergy wristband.
 */
export function PatientBanner({
  patient,
  villageCode = null,
  linkToRecord = false,
  actions,
  headingLevel = "p",
}: {
  patient: BannerPatient;
  villageCode?: string | null;
  /** Link the name to the patient record (from station screens). */
  linkToRecord?: boolean;
  actions?: ReactNode;
  /** `h1` when the banner names the page (the patient record). */
  headingLevel?: "h1" | "p";
}) {
  const cards = patientCards(patient);
  const Heading = headingLevel;
  const dateOfBirth = new Date(patient.dateOfBirth);

  return (
    <section
      aria-label="Patient"
      className="mb-3 border border-band-border bg-banner"
    >
      <div className="flex flex-col gap-2 px-3 py-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
        <div className="flex min-w-0 items-center gap-3 sm:flex-1">
          <PatientPhoto pictureUrl={patient.patientImageUrl} size={48} />
          <div className="min-w-0 flex-1">
            <Heading className="text-base leading-snug font-bold break-words sm:text-lg">
              {linkToRecord ? (
                <Link
                  href={paths.patientDetail(patient.id)}
                  className="hover:text-primary hover:underline"
                  title={`Open ${patient.name}'s record`}
                >
                  {patient.name}
                </Link>
              ) : (
                patient.name
              )}
            </Heading>
            <dl className="mt-0.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs touch:text-sm">
              <div className="flex gap-1">
                <dt className="text-muted-foreground">ID</dt>
                <dd className="font-mono font-semibold">
                  {formatPatientCode(villageCode, patient.id)}
                </dd>
              </div>
              <div className="flex gap-1">
                <dt className="sr-only">Age and sex</dt>
                <dd>
                  {calculateAge(dateOfBirth)} y{" "}
                  <span className="capitalize">{patient.gender}</span>
                </dd>
              </div>
              <div className="flex gap-1">
                <dt className="text-muted-foreground">DOB</dt>
                <dd className="tabular-nums">{formatDate(dateOfBirth)}</dd>
              </div>
              {patient.identificationNumber ? (
                <div className="flex gap-1">
                  <dt className="text-muted-foreground">ID no.</dt>
                  <dd>{patient.identificationNumber}</dd>
                </div>
              ) : null}
              {patient.contactNo ? (
                <div className="flex gap-1">
                  <dt className="text-muted-foreground">Phone</dt>
                  <dd className="tabular-nums">
                    <a
                      href={`tel:${patient.contactNo}`}
                      className="hover:underline"
                    >
                      {patient.contactNo}
                    </a>
                  </dd>
                </div>
              ) : null}
              {cards.length > 0 ? (
                <div className="flex gap-1">
                  <dt className="text-muted-foreground">Cards</dt>
                  <dd>{cards.join(", ")}</dd>
                </div>
              ) : null}
            </dl>
          </div>
        </div>
        {actions ? (
          <div className="flex flex-wrap gap-2 max-sm:*:flex-1">{actions}</div>
        ) : null}
      </div>
      <AllergyFlag allergy={patient.drugAllergy} variant="full" />
    </section>
  );
}
