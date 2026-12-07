import { createColumnHelper } from "@tanstack/react-table";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { PatientPhoto } from "@/components/PatientPhoto";
import { PatientCode } from "@/components/PatientCode";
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
    return <p className="text-sm text-slate-500">No diagnoses recorded</p>;
  }

  return (
    <ol className="space-y-2 whitespace-normal text-sm text-slate-700">
      {diagnoses.map((diagnosis, index) => (
        <li key={diagnosis.id}>
          <p className="font-semibold text-slate-900">Diagnosis {index + 1}</p>
          {diagnosis.category && <p>Category: {diagnosis.category}</p>}
          <p>{diagnosis.details}</p>
        </li>
      ))}
    </ol>
  );
}

const columnHelper = createColumnHelper<OrdersRouterListPendingItem>();

const columns = [
  columnHelper.accessor((visit) => visit.patientName, {
    id: "patient",
    header: "Patient",
    cell: ({ row }) => (
      <div className="flex w-32 flex-col items-center gap-1 text-center text-sm">
        <PatientCode
          villageCode={row.original.villageCode}
          villageColorHex={row.original.villageColorHex}
          id={row.original.patientId}
          className="font-medium text-slate-900"
        />
        <p className="whitespace-normal text-slate-900">
          {row.original.patientName}
        </p>
        <PatientPhoto
          pictureUrl={row.original.patientImageUrl}
          className="h-20 w-20 rounded-lg border border-slate-200 object-cover"
        />
      </div>
    ),
  }),
  columnHelper.accessor("visitDate", {
    header: "Visit On",
    cell: ({ row }) => (
      <span className="text-sm text-slate-700">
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

  function renderContent() {
    return (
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
              rowClassName={() => "align-top"}
            />
          </div>
        ) : null}
      </QueryStateView>
    );
  }

  return (
    <div className="min-h-screen flex-1 p-4 sm:p-6">
      <PageTitle title="Orders" />
      <PageHeader
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Orders" }]}
        title="Orders"
        description="Approve or cancel pending prescriptions."
      />
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {renderContent()}
      </div>
    </div>
  );
}

export default OrdersBasePage;
