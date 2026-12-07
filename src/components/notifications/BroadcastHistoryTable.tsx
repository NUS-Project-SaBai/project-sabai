import { createColumnHelper } from "@tanstack/react-table";
import { trpc } from "@/utils/trpc";
import LoadingSpinner from "@/components/LoadingSpinner";
import DataTable from "@/components/data-table/DataTable";
import SeverityPill from "@/components/notifications/SeverityPill";
import ExpandableText from "@/components/notifications/ExpandableText";
import { formatVisitDate } from "@/lib/utils/visit";
import type { BroadcastsRouterListItem } from "@/utils/trpc-types";

type BroadcastRow = BroadcastsRouterListItem;

function senderLabel(broadcast: BroadcastRow) {
  return broadcast.senderName ?? "Unknown";
}

const columnHelper = createColumnHelper<BroadcastRow>();

const columns = [
  columnHelper.accessor("severity", {
    header: "Severity",
    cell: ({ row }) => <SeverityPill severity={row.original.severity} />,
  }),
  columnHelper.accessor("title", {
    header: "Title",
    cell: ({ row }) => (
      // Titles can be up to 255 chars; wrap them like bodies.
      <p className="max-w-xs whitespace-normal break-words font-medium">
        {row.original.title}
      </p>
    ),
  }),
  columnHelper.accessor("body", {
    header: "Body",
    enableSorting: false,
    // Bodies can be long; let them wrap instead of widening the table.
    cell: ({ row }) => (
      <ExpandableText text={row.original.body} className="min-w-64 max-w-md" />
    ),
  }),
  columnHelper.accessor(senderLabel, {
    id: "sender",
    header: "Sent by",
  }),
  columnHelper.accessor("createdAt", {
    header: "Sent at",
    cell: ({ row }) => formatVisitDate(row.original.createdAt),
  }),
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
      <p className="p-12 text-center text-red-500">
        Failed to load broadcasts.
      </p>
    );
  }

  if (isLoading) {
    return <LoadingSpinner message="Loading broadcasts…" className="p-12" />;
  }

  if (!broadcasts || broadcasts.length === 0) {
    return <p className="p-12 text-center text-slate-500">No broadcasts yet</p>;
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
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <p className="font-semibold break-words text-slate-900">
          {broadcast.title}
        </p>
        <SeverityPill severity={broadcast.severity} />
      </div>
      <ExpandableText
        text={broadcast.body}
        className="leading-relaxed text-slate-700"
      />
      <p className="text-xs text-slate-500">
        {senderLabel(broadcast)} · {formatVisitDate(broadcast.createdAt)}
      </p>
    </li>
  );
}
