import { PatientPhoto } from "@/components/PatientPhoto";
import { PatientCode } from "@/components/PatientCode";
import { DetailRow } from "@/components/referrals/DetailRow";
import { calculateAge, formatPatientNameWithId } from "@/lib/utils/patient";
import { genderDropdown } from "@/types/patient";
import type { RouterOutput } from "@/utils/trpc";

type Referral = NonNullable<RouterOutput["referralRouter"]["getById"]>;

/** The fields of a fetched referral this section shows. */
export type ReferralOverview = Pick<
  Referral,
  | "patientId"
  | "patientName"
  | "patientImageUrl"
  | "patientGender"
  | "patientDateOfBirth"
  | "patientContactNo"
  | "patientHasPoorCard"
  | "patientHasBS2Card"
  | "patientHasSabaiCard"
  | "villageCode"
  | "villageColorHex"
  | "referredFor"
  | "referralNotes"
> & {
  /**
   * Legacy preformatted code. Retained so existing callers can keep passing it;
   * the section renders PatientCode from `patientId` and the village fields.
   */
  patientCode?: string;
};

/** Cards a patient can hold, in display order. */
const CARDS = [
  { label: "POOR", field: "patientHasPoorCard" },
  { label: "BS2", field: "patientHasBS2Card" },
  { label: "Sabai Card", field: "patientHasSabaiCard" },
] as const satisfies readonly {
  label: string;
  field: keyof ReferralOverview;
}[];

const Placeholder = ({ text }: { text: string }) => (
  <span className="text-slate-500">{text}</span>
);

/**
 * Read-only summary of the patient and why they were referred. First section
 * of the referral details accordion.
 */
export function ReferralOverviewSection({
  referral,
}: {
  referral: ReferralOverview;
}) {
  const cards = CARDS.filter((card) => referral[card.field]);
  const ageYears = calculateAge(referral.patientDateOfBirth);
  const genderLabel =
    genderDropdown.find((g) => g.value === referral.patientGender)?.label ??
    referral.patientGender;

  return (
    <>
      <div className="flex items-center gap-4 border-b border-slate-100 py-6">
        <PatientPhoto
          pictureUrl={referral.patientImageUrl}
          className="h-20 w-20 rounded-lg border border-slate-200 object-cover"
        />
        <div>
          <p className="text-lg font-semibold text-slate-900">
            {formatPatientNameWithId(referral.patientId, referral.patientName)}
          </p>
          <p className="text-sm text-slate-600">
            <PatientCode
              villageCode={referral.villageCode}
              villageColorHex={referral.villageColorHex}
              id={referral.patientId}
            />
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {ageYears} yrs • {genderLabel}
          </p>
        </div>
      </div>

      <dl className="divide-y divide-slate-100">
        <DetailRow label="Gender">{genderLabel}</DetailRow>
        <DetailRow label="Age">{ageYears} years</DetailRow>
        <DetailRow label="Date of Birth">
          {new Date(referral.patientDateOfBirth).toLocaleDateString()}
        </DetailRow>
        <DetailRow label="Phone Number">
          {referral.patientContactNo || <Placeholder text="Not recorded" />}
        </DetailRow>
        <DetailRow label="Cards">
          {cards.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {cards.map((card) => (
                <li
                  key={card.label}
                  className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200"
                >
                  {card.label}
                </li>
              ))}
            </ul>
          ) : (
            <Placeholder text="No cards" />
          )}
        </DetailRow>
        <DetailRow label="Referral Type">{referral.referredFor}</DetailRow>
        <DetailRow label="Referral Notes">
          {referral.referralNotes ? (
            <p className="whitespace-pre-wrap">{referral.referralNotes}</p>
          ) : (
            <Placeholder text="No notes entered" />
          )}
        </DetailRow>
      </dl>
    </>
  );
}
