import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { createColumnHelper } from "@tanstack/react-table";
import { Building2, ChevronRight } from "lucide-react";
import { cn } from "cn";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { AppPanel } from "@/components/app/AppPanel";
import { Button } from "@/components/ui/button";
import { PatientCode } from "@/components/PatientCode";
import { PatientPhoto } from "@/components/PatientPhoto";
import DataTable from "@/components/data-table/DataTable";
import QueryStateView from "@/components/interactive/QueryStateView";
import { ReferralStateDropdown } from "@/components/referrals/ReferralStateDropdown";
import { ReferralStatusFilter } from "@/components/referrals/ReferralStatusFilter";
import { ReferralPdfLink } from "@/components/referrals/ReferralPdfLink";
import {
  REFERRAL_STATES,
  type ReferralState,
} from "@/lib/constants/referralStates";
import { formatShortVisitDate } from "@/lib/utils/visit";
import { paths } from "@/utils/paths";
import { trpc } from "@/utils/trpc";
import type { ReferralRouterListItem } from "@/utils/trpc-types";

type Referral = ReferralRouterListItem;

const ROW_LINK_LABEL = "Open referral for";
const EMPTY_MESSAGE =
  "No referrals yet. Referrals made during consults will appear here.";

const stretchedLink =
  "after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring";

function statusLabel(referral: Referral) {
  return `Referral status for ${referral.patientName}`;
}

/** What the doctor referred for, with the notes on one clamped line. */
function ReferredFor({
  referral,
  className,
}: {
  referral: Referral;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="font-bold text-chrome">{referral.referredFor}</p>
      {referral.referralNotes ? (
        <p className="line-clamp-1 text-xs text-muted-foreground touch:text-[0.8125rem]">
          {referral.referralNotes}
        </p>
      ) : null}
    </div>
  );
}

const columnHelper = createColumnHelper<Referral>();

/** Called when a row's status was changed from this list. */
type OnStatusSaved = (referralId: number) => void;

const makeColumns = (onStatusSaved: OnStatusSaved) => [
  columnHelper.accessor((referral) => referral.patientName, {
    id: "patient",
    header: "Patient",
    cell: ({ row }) => (
      <span className="flex min-w-0 items-center gap-2.5">
        <PatientPhoto pictureUrl={row.original.patientImageUrl} size={32} />
        <span className="min-w-0">
          <span className="block truncate font-semibold">
            {row.original.patientName}
          </span>
          <PatientCode
            villageCode={row.original.villageCode}
            villageColorHex={row.original.villageColorHex}
            id={row.original.patientId}
            className="text-xs text-muted-foreground"
          />
        </span>
      </span>
    ),
  }),
  columnHelper.accessor("referredFor", {
    header: "Referred for",
    cell: ({ row }) => (
      <ReferredFor referral={row.original} className="max-w-md" />
    ),
  }),
  columnHelper.accessor((referral) => new Date(referral.createdAt).getTime(), {
    id: "referred",
    header: "Referred",
    cell: ({ row }) => (
      <span className="whitespace-nowrap tabular-nums">
        {formatShortVisitDate(row.original.createdAt)}
      </span>
    ),
  }),
  columnHelper.accessor("referralState", {
    header: "Status",
    cell: ({ row }) => (
      <ReferralStateDropdown
        referralId={row.original.id}
        referralState={row.original.referralState}
        label={statusLabel(row.original)}
        className="w-32"
        onSaved={() => onStatusSaved(row.original.id)}
      />
    ),
  }),
  columnHelper.display({
    id: "pdf",
    header: () => <span className="sr-only">PDF</span>,
    enableSorting: false,
    meta: { className: "w-10 pr-0" },
    cell: ({ row }) => <ReferralPdfLink referralId={row.original.id} compact />,
  }),
];

/** Phone card: the patient opens the referral; status and PDF act alone. */
function ReferralCard({
  referral,
  onStatusSaved,
}: {
  referral: Referral;
  onStatusSaved: OnStatusSaved;
}) {
  return (
    <li className="relative flex items-start gap-3 px-3 py-2.5 hover:bg-accent/60 has-[a.row-link:focus-visible]:bg-accent">
      <PatientPhoto pictureUrl={referral.patientImageUrl} size={40} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <Link
              href={paths.referralsDetail(referral.id)}
              className={cn(
                "row-link block truncate text-base font-semibold",
                stretchedLink,
              )}
            >
              <span className="sr-only">{ROW_LINK_LABEL} </span>
              {referral.patientName}
            </Link>
            <p className="flex flex-wrap items-center gap-x-2 text-[0.8125rem] text-muted-foreground">
              <PatientCode
                villageCode={referral.villageCode}
                villageColorHex={referral.villageColorHex}
                id={referral.patientId}
              />
              <span className="tabular-nums">
                {formatShortVisitDate(referral.createdAt)}
              </span>
            </p>
          </div>
          <ChevronRight
            aria-hidden
            className="mt-1 size-4 shrink-0 text-muted-foreground"
          />
        </div>
        <ReferredFor referral={referral} className="text-sm" />
        <div className="relative z-[1] mt-1 flex items-center gap-2">
          <ReferralStateDropdown
            referralId={referral.id}
            referralState={referral.referralState}
            label={statusLabel(referral)}
            className="flex-1"
            onSaved={() => onStatusSaved(referral.id)}
          />
          <ReferralPdfLink referralId={referral.id} compact />
        </div>
      </div>
    </li>
  );
}

const NO_IDS: readonly number[] = [];

function parseStatus(
  value: string | string[] | undefined,
): ReferralState | null {
  return REFERRAL_STATES.find((state) => state === value) ?? null;
}

function ReferralsPage() {
  const router = useRouter();
  // In the URL (?status=New), so the filter survives opening a referral and
  // coming back.
  const status = parseStatus(router.query.status);
  const setStatus = (next: ReferralState | null) => {
    const { status: _old, ...rest } = router.query;
    void router.replace(
      {
        pathname: router.pathname,
        query: next ? { ...rest, status: next } : rest,
      },
      undefined,
      { shallow: true },
    );
  };

  // Rows whose status was changed under the current filter stay listed until
  // the filter changes, so a row does not vanish under the cursor.
  const [kept, setKept] = useState<{
    status: ReferralState | null;
    ids: readonly number[];
  }>({ status: null, ids: [] });
  const keptIds = kept.status === status ? kept.ids : NO_IDS;
  const keepRow: OnStatusSaved = (referralId) =>
    setKept((current) => ({
      status,
      ids: [...(current.status === status ? current.ids : []), referralId],
    }));

  const referralsQuery = trpc.referralRouter.list.useQuery();
  const referrals = referralsQuery.data;

  const rows = status
    ? (referrals ?? []).filter(
        (referral) =>
          referral.referralState === status || keptIds.includes(referral.id),
      )
    : (referrals ?? []);
  const columns = makeColumns(keepRow);

  return (
    <div className="flex flex-col gap-3">
      <PageTitle title="Referrals" />
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: paths.home() },
          { label: "Referrals" },
        ]}
        title="Referrals"
        className="mb-0"
        actions={
          <Button asChild variant="outline">
            <Link href={paths.settingsReferralPartners()}>
              <Building2 aria-hidden />
              Partner clinics
            </Link>
          </Button>
        }
      />
      <ReferralStatusFilter
        states={(referrals ?? []).map((referral) => referral.referralState)}
        value={status}
        onChange={setStatus}
        isLoading={referralsQuery.isLoading}
      />
      <AppPanel
        title={status ? `${status} referrals` : "All referrals"}
        description={
          referrals && referrals.length > 0 ? `${rows.length} shown` : null
        }
        flush
      >
        <QueryStateView
          query={referralsQuery}
          loadingMessage="Loading referrals..."
          errorMessage="Referrals could not be loaded."
          emptyMessage={EMPTY_MESSAGE}
          onRetry={() => void referralsQuery.refetch()}
        >
          {() => (
            <DataTable
              columns={columns}
              data={rows}
              getRowId={(referral) => String(referral.id)}
              emptyMessage={
                status ? `No ${status.toLowerCase()} referrals.` : EMPTY_MESSAGE
              }
              getRowHref={(referral) => paths.referralsDetail(referral.id)}
              rowLinkLabel={ROW_LINK_LABEL}
              mobileListLabel="Referrals"
              mobileCard={(referral) => (
                <ReferralCard referral={referral} onStatusSaved={keepRow} />
              )}
            />
          )}
        </QueryStateView>
      </AppPanel>
    </div>
  );
}

export default ReferralsPage;
