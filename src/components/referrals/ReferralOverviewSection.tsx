import Link from "next/link";
import { Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DetailRow } from "@/components/referrals/DetailRow";
import { ReferralPdfLink } from "@/components/referrals/ReferralPdfLink";
import { ReferralStateDropdown } from "@/components/referrals/ReferralStateDropdown";
import { formatVisitDate } from "@/lib/utils/visit";
import { paths } from "@/utils/paths";
import type { RouterOutput } from "@/utils/trpc";

type Referral = NonNullable<RouterOutput["referralRouter"]["getById"]>;

export type ReferralOverview = Pick<
  Referral,
  | "id"
  | "referralState"
  | "referredFor"
  | "referralNotes"
  | "createdAt"
  | "patientId"
  | "patientName"
  | "patientContactNo"
>;

/**
 * The referral at a glance for the side rail: status (what people come to
 * change), what the doctor referred for, when, and the patient's phone for
 * the PN team to call.
 */
export function ReferralOverviewSection({
  referral,
}: {
  referral: ReferralOverview;
}) {
  return (
    <dl className="divide-y divide-border">
      <DetailRow label="Status">
        <ReferralStateDropdown
          referralId={referral.id}
          referralState={referral.referralState}
        />
      </DetailRow>
      <DetailRow label="Referred for">
        <p className="font-bold text-chrome">{referral.referredFor}</p>
        {referral.referralNotes ? (
          <p className="whitespace-pre-wrap">{referral.referralNotes}</p>
        ) : (
          <p className="text-muted-foreground">No notes</p>
        )}
      </DetailRow>
      <DetailRow label="Referred">
        <p className="tabular-nums">{formatVisitDate(referral.createdAt)}</p>
        <div className="mt-1.5 flex flex-wrap gap-2 max-sm:*:flex-1">
          <Button asChild variant="outline">
            <Link href={paths.consultsDetail(referral.patientId)}>
              <Stethoscope aria-hidden />
              Consults
            </Link>
          </Button>
          <ReferralPdfLink referralId={referral.id} />
        </div>
      </DetailRow>
      <DetailRow label="Patient phone">
        {referral.patientContactNo ? (
          <a
            href={`tel:${referral.patientContactNo.replace(/[^\d+]/g, "")}`}
            className="font-mono text-primary tabular-nums underline-offset-2 hover:underline"
          >
            {referral.patientContactNo}
          </a>
        ) : (
          <span className="text-muted-foreground">
            Not recorded. Add it on the patient record.
          </span>
        )}
      </DetailRow>
    </dl>
  );
}
