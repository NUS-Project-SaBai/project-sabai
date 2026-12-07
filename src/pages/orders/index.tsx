import { createColumnHelper } from "@tanstack/react-table";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { PatientIdentity } from "@/components/PatientIdentity";
import DataTable from "@/components/data-table/DataTable";
import QueryStateView from "@/components/interactive/QueryStateView";
import {
  PendingOrderItem,
  type PendingVisit,
} from "@/components/orders/PendingOrderItem";
import { formatVisitDate } from "@/lib/utils/visit";
import { trpc } from "@/utils/trpc";
import type { OrdersRouterListPendingItem } from "@/utils/trpc-types";

function Diagnoses({ diagnoses }: { diagnoses: PendingVisit["diagnoses"] }) {
  if (diagnoses.length === 0) {
    return <p className="text-sm text-muted-foreground">None recorded</p>;
  }

  return (
    <ul className="space-y-1 whitespace-normal text-sm">
      {diagnoses.map((diagnosis) => (
        <li key={diagnosis.id}>
          {diagnosis.category && (
            <span className="font-medium">{diagnosis.category}: </span>
          )}
          {diagnosis.details}
        </li>
      ))}
    </ul>
  );
}

const columnHelper = createColumnHelper<OrdersRouterListPendingItem>();

const columns = [
  columnHelper.accessor((visit) => visit.patientName, {
    id: "patient",
    header: "Patient",
    cell: ({ row }) => (
      <div className="w-48">
        <PatientIdentity
          patient={{
            id: row.original.patientId,
            name: row.original.patientName,
            villageCode: row.original.villageCode,
            villageColorHex: row.original.villageColorHex,
            patientImageUrl: row.original.patientImageUrl,
          }}
        />
      </div>
    ),
  }),
  columnHelper.accessor("visitDate", {
    header: "Visit On",
    cell: ({ row }) => (
      <span className="whitespace-nowrap text-sm tabular-nums">
        {formatVisitDate(row.original.visitDate)}
      </span>
    ),
  }),
  columnHelper.display({
    id: "diagnoses",
    header: "Diagnoses",
    enableSorting: false,
    cell: ({ row }) => (
      <div className="w-48 sm:w-64">
        <Diagnoses diagnoses={row.original.diagnoses} />
      </div>
    ),
  }),
  columnHelper.display({
    id: "prescriptions",
    header: "Prescriptions",
    enableSorting: false,
    cell: ({ row }) => (
      <ul className="w-80 divide-y divide-slate-200 sm:w-96">
        {row.original.orders.map((order) => (
          <PendingOrderItem key={order.id} order={order} />
        ))}
      </ul>
    ),
  }),
];

function OrdersBasePage() {
  const {
    data: visits,
    isLoading,
    isError,
    refetch,
  } = trpc.ordersRouter.listPending.useQuery();

  return (
    <div className="min-h-dvh flex-1 p-4 sm:p-6">
      <PageTitle title="Orders" />
      <PageHeader
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Orders" }]}
        title="Orders"
        description="Approve or cancel pending prescriptions."
      />
      <div className="overflow-hidden rounded-lg border bg-card">
        <QueryStateView
          isLoading={isLoading}
          isError={isError}
          isEmpty={!visits || visits.length === 0}
          loadingMessage="Loading orders…"
          emptyMessage="No pending orders. Orders placed during consults will appear here."
          onRetry={refetch}
        >
          {visits ? (
            <div className="overflow-x-auto">
              <DataTable
                columns={columns}
                data={visits}
                getRowId={(visit) => String(visit.visitId)}
                emptyMessage="No pending orders. Orders placed during consults will appear here."
                rowClassName={() => "[&>td]:align-top"}
              />
            </div>
          ) : null}
        </QueryStateView>
      </div>
    </div>
  );
}

export default OrdersBasePage;
