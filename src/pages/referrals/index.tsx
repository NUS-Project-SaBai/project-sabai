import { ReactNode } from "react";
import Link from "next/link";
import { createColumnHelper } from "@tanstack/react-table";
import { HiOutlineEye, HiOutlinePencilSquare } from "react-icons/hi2";
import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { PatientPhoto } from "@/components/PatientPhoto";
import { PatientCode } from "@/components/PatientCode";
import { PatientCard } from "@/components/PatientCard";
import DataTable from "@/components/data-table/DataTable";
import QueryStateView from "@/components/interactive/QueryStateView";
import { ReferralStateDropdown } from "@/components/referrals/ReferralStateDropdown";
import ReferralsLayout from "@/components/referrals/ReferralsLayout";
import { ReferralPdfLink } from "@/components/referrals/ReferralPdfLink";
import { formatVisitDate } from "@/lib/utils/visit";
import { trpc } from "@/utils/trpc";
import { paths } from "@/utils/paths";
import type { ReferralRouterListItem } from "@/utils/trpc-types";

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

const columnHelper = createColumnHelper<ReferralRouterListItem>();

const columns = [
  columnHelper.display({
    id: "photo",
    header: "Photo",
    enableSorting: false,
    cell: ({ row }) => (
      <PatientPhoto pictureUrl={row.original.patientImageUrl} />
    ),
  }),
  columnHelper.accessor((referral) => referral.patientName, {
    id: "summary",
    header: "Referral Summary",
    cell: ({ row }) => (
      <div className="w-28 space-y-1 whitespace-normal text-sm sm:w-auto">
        <p className="font-medium text-slate-900">
          <PatientCode
            villageCode={row.original.villageCode}
            villageColorHex={row.original.villageColorHex}
            id={row.original.patientId}
          />
        </p>
        <p className="text-slate-900">{row.original.patientName}</p>
        <p className="text-slate-600">
          Referred for: {row.original.referredFor}
        </p>
        <p className="text-slate-500">
          Visited on: {formatVisitDate(row.original.consultDate)}
        </p>
      </div>
    ),
  }),
  columnHelper.accessor("referralState", {
    header: "Referral Status",
    cell: ({ row }) => (
      <div className="w-24 sm:w-48">
        <ReferralStateDropdown
          referralId={row.original.id}
          referralState={row.original.referralState}
        />
      </div>
    ),
  }),
  columnHelper.display({
    id: "actions",
    header: "Actions",
    enableSorting: false,
    cell: ({ row }) => (
      <div className="w-44">
        <ReferralLinks referral={row.original} />
      </div>
    ),
  }),
];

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
          <DataTable
            columns={columns}
            data={referrals}
            getRowId={(referral) => String(referral.id)}
            emptyMessage="No referrals yet. Referrals made during consults will appear here."
            mobileCard={(referral) => (
              <PatientCard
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
            )}
          />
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
