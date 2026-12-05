import { ReactNode } from "react";
import Link from "next/link";
import { HiOutlineEye, HiOutlinePencilSquare } from "react-icons/hi2";
import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { PatientPhoto } from "@/components/PatientPhoto";
import { PatientCode } from "@/components/PatientCode";
import { PatientCard, PatientCardList } from "@/components/PatientCard";
import QueryStateView from "@/components/interactive/QueryStateView";
import TableHeader from "@/components/TableHeader";
import TableRow from "@/components/TableRow";
import TableCell from "@/components/TableCell";
import { ReferralStateDropdown } from "@/components/referrals/ReferralStateDropdown";
import ReferralsLayout from "@/components/referrals/ReferralsLayout";
import { ReferralPdfLink } from "@/components/referrals/ReferralPdfLink";
import { formatVisitDate } from "@/lib/utils/visit";
import { trpc } from "@/utils/trpc";
import { paths } from "@/utils/paths";

function ReferralLinks({
  referral,
}: {
  referral: { id: number; patientId: number };
}) {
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

function ReferralsPage() {
  const {
    data: referrals,
    isLoading,
    isError,
    refetch,
  } = trpc.referralRouter.list.useQuery();

  function renderContent() {
    return (
      <QueryStateView
        isLoading={isLoading}
        isError={isError}
        isEmpty={!referrals || referrals.length === 0}
        loadingMessage="Loading referrals..."
        emptyMessage="No referrals yet. Referrals made during consults will appear here."
        onRetry={refetch}
      >
        {referrals ? (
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
                    <p className="text-slate-600">
                      Referred for: {referral.referredFor}
                    </p>
                    <p className="text-slate-500">
                      Visited on: {formatVisitDate(referral.consultDate)}
                    </p>
                  </div>
                  <div className="w-full">
                    <ReferralStateDropdown
                      referralId={referral.id}
                      referralState={referral.referralState}
                    />
                  </div>
                  <ReferralLinks referral={referral} />
                </PatientCard>
              ))}
            </PatientCardList>

            {/* Tablet and desktop screens: full table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full divide-y divide-slate-200">
                <TableHeader
                  headers={[
                    "Photo",
                    "Referral Summary",
                    "Referral Status",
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
                        <div className="w-28 space-y-1 whitespace-normal text-sm sm:w-auto">
                          <p className="font-medium text-slate-900">
                            <PatientCode
                              villageCode={referral.villageCode}
                              villageColorHex={referral.villageColorHex}
                              id={referral.patientId}
                            />
                          </p>
                          <p className="text-slate-900">
                            {referral.patientName}
                          </p>
                          <p className="text-slate-600">
                            Referred for: {referral.referredFor}
                          </p>
                          <p className="text-slate-500">
                            Visited on: {formatVisitDate(referral.consultDate)}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="w-24 sm:w-48">
                          <ReferralStateDropdown
                            referralId={referral.id}
                            referralState={referral.referralState}
                          />
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="w-44">
                          <ReferralLinks referral={referral} />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </QueryStateView>
    );
  }

  return (
    <div className="min-h-screen flex-1 p-4 sm:p-6">
      <PageTitle title="Referrals" />
      <PageHeader
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Referrals" }]}
        title="Referrals"
        description="Track patients referred for further care."
      />
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {renderContent()}
      </div>
    </div>
  );
}

ReferralsPage.getLayout = (page: ReactNode) =>
  withDefaultLayout(<ReferralsLayout>{page}</ReferralsLayout>);

export default ReferralsPage;
