import { createColumnHelper } from "@tanstack/react-table";
import { trpc } from "@/utils/trpc";
import LoadingSpinner from "@/components/LoadingSpinner";
import DataTable from "@/components/data-table/DataTable";
import SeverityPill from "@/components/notifications/SeverityPill";
import ExpandableText from "@/components/notifications/ExpandableText";
import { formatShortVisitDate, formatVisitDate } from "@/lib/utils/visit";
import type { BroadcastsRouterListItem } from "@/utils/trpc-types";

type BroadcastRow = BroadcastsRouterListItem;

function senderLabel(broadcast: BroadcastRow) {
  return broadcast.senderName ?? "Unknown";
}

/** Short date in the list; the full date and time on hover. */
function SentAt({ date }: { date: Date }) {
  return (
    <time
      dateTime={new Date(date).toISOString()}
      title={formatVisitDate(date)}
      className="whitespace-nowrap tabular-nums"
    >
      {formatShortVisitDate(date)}
    </time>
  );
}

const columnHelper = createColumnHelper<BroadcastRow>();

const columns = [
  columnHelper.accessor("severity", {
    header: "Severity",
    meta: { className: "w-24" },
    cell: ({ row }) => <SeverityPill severity={row.original.severity} />,
  }),
  columnHelper.accessor("title", {
    header: "Broadcast",
    cell: ({ row }) => (
      <div className="max-w-xl min-w-56 whitespace-normal">
        <p className="font-semibold break-words">{row.original.title}</p>
        <ExpandableText
          text={row.original.body}
          className="text-muted-foreground"
        />
      </div>
    ),
  }),
  columnHelper.accessor(senderLabel, {
    id: "sender",
    header: "Sent by",
    meta: { className: "max-lg:hidden" },
  }),
  columnHelper.accessor(
    (broadcast) => new Date(broadcast.createdAt).getTime(),
    {
      id: "sentAt",
      header: "Sent",
      cell: ({ row }) => <SentAt date={row.original.createdAt} />,
    },
  ),
];

export default function BroadcastHistoryTable() {
  // The router already returns the newest broadcasts first.
  const {
    data: broadcasts,
    isLoading,
    isError,
  } = trpc.broadcastsRouter.list.useQuery();

  // A failed background refetch keeps the cached rows, so only show the error
  // when there is nothing to display.
  if (isError && !broadcasts) {
    return (
      <p role="alert" className="px-3 py-10 text-center text-destructive">
        Failed to load broadcasts.
      </p>
    );
  }

  if (isLoading) {
    return <LoadingSpinner message="Loading broadcasts…" className="p-10" />;
  }

  if (!broadcasts || broadcasts.length === 0) {
    return (
      <p className="px-3 py-10 text-center text-muted-foreground">
        No broadcasts yet
      </p>
    );
  }

  return (
    <DataTable
      columns={columns}
      data={broadcasts}
      getRowId={(broadcast) => String(broadcast.id)}
      emptyMessage="No broadcasts yet"
      mobileListLabel="Broadcast history"
      mobileCard={(broadcast) => <BroadcastCard broadcast={broadcast} />}
    />
  );
}

function BroadcastCard({ broadcast }: { broadcast: BroadcastRow }) {
  return (
    <li className="flex flex-col gap-1 px-3 py-2.5">
      <div className="flex items-start justify-between gap-3">
        <p className="font-semibold break-words">{broadcast.title}</p>
        <SeverityPill severity={broadcast.severity} />
      </div>
      <ExpandableText text={broadcast.body} className="text-foreground" />
      <p className="text-xs text-muted-foreground touch:text-[0.8125rem]">
        {senderLabel(broadcast)} · <SentAt date={broadcast.createdAt} />
      </p>
    </li>
  );
}
