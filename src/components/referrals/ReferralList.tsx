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
import { formatPatientNameWithId } from "@/lib/utils/patient";
import { formatVisitDate } from "@/lib/utils/visit";
import type { RouterOutput } from "@/utils/trpc";
import { paths } from "@/utils/paths";

export type ReferralListItem = RouterOutput["referralRouter"]["list"][number];

function isDentalReferral(referral: ReferralListItem) {
  return referral.source === "dental";
}

function listItemKey(referral: ReferralListItem) {
  return `${referral.source}-${referral.id}`;
}

function ReferralLinks({ referral }: { referral: ReferralListItem }) {
  if (isDentalReferral(referral)) {
    return (
      <div className="flex w-full flex-col gap-2">
        <Link
          href={paths.dentalDetail(referral.patientId)}
          className="inline-flex items-center justify-center gap-2 whitespace-normal rounded-lg bg-emerald-600 px-3 py-2 text-center text-sm text-white transition hover:bg-emerald-700"
        >
          <HiOutlinePencilSquare className="h-5 w-5 shrink-0" />
          Dental consultation
        </Link>
        <Link
          href={paths.consultsDetail(referral.patientId)}
          className="inline-flex items-center justify-center gap-2 whitespace-normal rounded-lg border border-slate-300 px-3 py-2 text-center text-sm text-slate-800 transition hover:bg-slate-50"
        >
          <HiOutlineEye className="h-5 w-5 shrink-0" />
          Go to patient&apos;s consults
        </Link>
        <ReferralPdfLink
          dental
          referralId={referral.id}
          className="whitespace-normal px-3 py-2 text-center text-sm"
        />
      </div>
    );
  }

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

/** Status above bus run: one column in the table, one block on a card. */
function ReferralDropdowns({ referral }: { referral: ReferralListItem }) {
  // Dental referrals are not in the `referrals` table, so status and bus run
  // cannot be saved yet.
  if (isDentalReferral(referral)) {
    return (
      <div className="w-full space-y-2 text-sm text-slate-600">
        <p>Status: {referral.referralState}</p>
        <p>Bus run: Not scheduled</p>
      </div>
    );
  }

  return (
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
  );
}

function ReferralSummary({ referral }: { referral: ReferralListItem }) {
  return (
    <>
      {referral.referralSummary && (
        <p className="wrap-break-word font-medium">
          {referral.referralSummary}
        </p>
      )}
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
            key={listItemKey(referral)}
            pictureUrl={referral.patientImageUrl}
            patientCode={
              <PatientCode
                villageCode={referral.villageCode}
                villageColorHex={referral.villageColorHex}
                id={referral.patientId}
              />
            }
            name={formatPatientNameWithId(
              referral.patientId,
              referral.patientName,
            )}
          >
            <div className="space-y-1 text-sm">
              <ReferralSummary referral={referral} />
            </div>
            <ReferredToBadge
              partnerId={referral.referredToId}
              partnerName={referral.referredToName}
            />
            <ReferralDropdowns referral={referral} />
            <ReferralLinks referral={referral} />
          </PatientCard>
        ))}
      </PatientCardList>

      {/* Tablet and desktop screens: full table */}
      <div className="hidden overflow-x-auto md:block">
        {/* The bus run view renders one table per run, so the columns get
            fixed widths to line up across them; the summary takes the rest.
            Widths include the cells' padding. */}
        <table className="w-full min-w-[69rem] table-fixed divide-y divide-slate-200">
          <colgroup>
            <col className="w-44" />
            <col />
            <col className="w-48" />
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
              "Status / Bus Run",
              "Actions",
            ]}
          />
          <tbody className="divide-y divide-slate-200 bg-white">
            {referrals.map((referral) => (
              <TableRow key={listItemKey(referral)}>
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
                    <p className="text-slate-900">
                      {formatPatientNameWithId(
                        referral.patientId,
                        referral.patientName,
                      )}
                    </p>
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
                  <ReferralDropdowns referral={referral} />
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
