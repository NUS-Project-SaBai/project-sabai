import Link from "next/link";
import { HiOutlineEye, HiOutlinePencilSquare } from "react-icons/hi2";
import { PatientPhoto } from "@/components/PatientPhoto";
import { PatientCode } from "@/components/PatientCode";
import { PatientCard, PatientCardList } from "@/components/PatientCard";
import TableHeader from "@/components/TableHeader";
import TableRow from "@/components/TableRow";
import TableCell from "@/components/TableCell";
import { ReferralStateDropdown } from "@/components/referrals/ReferralStateDropdown";
import { ReferralRunDropdown } from "@/components/referrals/ReferralRunDropdown";
import { ReferralPdfLink } from "@/components/referrals/ReferralPdfLink";
import { ReferredToBadge } from "@/components/referrals/ReferredToBadge";
import { formatVisitDate } from "@/lib/utils/visit";
import type { RouterOutput } from "@/utils/trpc";
import { paths } from "@/utils/paths";

export type ReferralListItem = RouterOutput["referralRouter"]["list"][number];

function ReferralLinks({ referral }: { referral: ReferralListItem }) {
  return (
    <div className="flex w-full flex-col gap-2">
      <Link
        href={paths.referralsDetail(referral.id)}
        className="inline-flex items-center justify-center gap-2 whitespace-normal rounded-lg bg-emerald-600 px-3 py-2 text-center text-sm text-white transition hover:bg-emerald-700"
      >
        <HiOutlinePencilSquare className="h-5 w-5 shrink-0" />
        Referral Details
      </Link>
      <Link
        href={paths.consultsDetail(referral.patientId)}
        className="inline-flex items-center justify-center gap-2 whitespace-normal rounded-lg border border-slate-300 px-3 py-2 text-center text-sm text-slate-800 transition hover:bg-slate-50"
      >
        <HiOutlineEye className="h-5 w-5 shrink-0" />
        Go to patient&apos;s consults
      </Link>
      {/* Sized like the links above rather than a Button size */}
      <ReferralPdfLink
        referralId={referral.id}
        className="whitespace-normal px-3 py-2 text-center text-sm"
      />
    </div>
  );
}

function ReferralSummary({ referral }: { referral: ReferralListItem }) {
  return (
    <>
      <p className="text-slate-600">Referred for: {referral.referredFor}</p>
      <p className="text-slate-500">
        Visited on: {formatVisitDate(referral.consultDate)}
      </p>
    </>
  );
}

/**
 * Referrals as stacked cards on mobile and a table on larger screens, each
 * with its status and bus run dropdowns and links to the referral and consults.
 */
export function ReferralList({ referrals }: { referrals: ReferralListItem[] }) {
  return (
    <>
      {/* Mobile screens: stacked cards */}
      <PatientCardList>
        {referrals.map((referral) => (
          <PatientCard
            key={referral.id}
            pictureUrl={referral.patientImageUrl}
            patientCode={
              <PatientCode
                villageCode={referral.villageCode}
                villageColorHex={referral.villageColorHex}
                id={referral.patientId}
              />
            }
            name={referral.patientName}
          >
            <div className="space-y-1 text-sm">
              <ReferralSummary referral={referral} />
            </div>
            <ReferredToBadge
              partnerId={referral.referredToId}
              partnerName={referral.referredToName}
            />
            <div className="w-full space-y-2">
              <ReferralStateDropdown
                referralId={referral.id}
                referralState={referral.referralState}
              />
              <ReferralRunDropdown
                referralId={referral.id}
                referralRunId={referral.referralRunId}
              />
            </div>
            <ReferralLinks referral={referral} />
          </PatientCard>
        ))}
      </PatientCardList>

      {/* Tablet and desktop screens: full table */}
      <div className="hidden overflow-x-auto md:block">
        {/* The bus run view renders one table per run, so the columns get
            fixed widths to line up across them; the summary takes the rest.
            Widths include the cells' padding. */}
        <table className="w-full min-w-[82rem] table-fixed divide-y divide-slate-200">
          <colgroup>
            <col className="w-44" />
            <col />
            <col className="w-48" />
            <col className="w-52" />
            {/* Fits the longest run label, "Wed 30 Dec 2026 · 12:00 PM
                (inactive)", without cutting it off */}
            <col className="w-88" />
            <col className="w-56" />
          </colgroup>
          <TableHeader
            headers={[
              "Photo",
              "Referral Summary",
              "Referred To",
              "Referral Status",
              "Bus Run",
              "Actions",
            ]}
          />
          <tbody className="divide-y divide-slate-200 bg-white">
            {referrals.map((referral) => (
              <TableRow key={referral.id}>
                <TableCell>
                  <PatientPhoto pictureUrl={referral.patientImageUrl} />
                </TableCell>
                <TableCell>
                  <div className="space-y-1 whitespace-normal text-sm">
                    <p className="font-medium text-slate-900">
                      <PatientCode
                        villageCode={referral.villageCode}
                        villageColorHex={referral.villageColorHex}
                        id={referral.patientId}
                      />
                    </p>
                    <p className="text-slate-900">{referral.patientName}</p>
                    <ReferralSummary referral={referral} />
                  </div>
                </TableCell>
                <TableCell>
                  <ReferredToBadge
                    partnerId={referral.referredToId}
                    partnerName={referral.referredToName}
                  />
                </TableCell>
                <TableCell>
                  <ReferralStateDropdown
                    referralId={referral.id}
                    referralState={referral.referralState}
                  />
                </TableCell>
                <TableCell>
                  <ReferralRunDropdown
                    referralId={referral.id}
                    referralRunId={referral.referralRunId}
                  />
                </TableCell>
                <TableCell>
                  <ReferralLinks referral={referral} />
                </TableCell>
              </TableRow>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
