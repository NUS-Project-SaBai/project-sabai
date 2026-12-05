import { PatientPhoto } from "@/components/PatientPhoto";
import { PatientCode } from "@/components/PatientCode";
import { DetailRow } from "@/components/referrals/DetailRow";
import { calculateAge } from "@/lib/utils/patient";
import type { RouterOutput } from "@/utils/trpc";

type Referral = NonNullable<RouterOutput["referralRouter"]["getById"]>;

export type ReferralOverview = Pick<
  Referral,
  | "patientId"
  | "patientName"
  | "patientImageUrl"
  | "patientDateOfBirth"
  | "patientContactNo"
  | "patientHasPoorCard"
  | "patientHasBS2Card"
  | "patientHasSabaiCard"
  | "villageCode"
  | "villageColorHex"
  | "referredFor"
  | "referralNotes"
>;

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

export function ReferralOverviewSection({
  referral,
}: {
  referral: ReferralOverview;
}) {
  const cards = CARDS.filter((card) => referral[card.field]);

  return (
    <>
      <div className="flex items-center gap-4 border-b border-slate-100 py-6">
        <PatientPhoto
          pictureUrl={referral.patientImageUrl}
          className="h-20 w-20 rounded-lg border border-slate-200 object-cover"
        />
        <div>
          <p className="text-lg font-semibold text-slate-900">
            {referral.patientName}
          </p>
          <p className="text-sm text-slate-600">
            <PatientCode
              villageCode={referral.villageCode}
              villageColorHex={referral.villageColorHex}
              id={referral.patientId}
            />
          </p>
        </div>
      </div>

      <dl className="divide-y divide-slate-100">
        <DetailRow label="Date of Birth">
          {new Date(referral.patientDateOfBirth).toLocaleDateString()} (
          {calculateAge(referral.patientDateOfBirth)} years)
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
