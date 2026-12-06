import Link from "next/link";
import { AllergyFlag } from "@/components/patient/AllergyFlag";
import { cn } from "cn";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { PatientCode } from "@/components/PatientCode";
import { PatientPhoto } from "@/components/PatientPhoto";
import { AppPanel } from "@/components/app/AppPanel";
import QueryStateView from "@/components/interactive/QueryStateView";
import {
  PendingOrderItem,
  type PendingVisit,
} from "@/components/orders/PendingOrderItem";
import { formatVisitDate } from "@/lib/utils/visit";
import { trpc } from "@/utils/trpc";
import { paths } from "@/utils/paths";

const EMPTY_MESSAGE =
  "No pending orders. Orders placed during consults will appear here.";

const headClass =
  "h-8 border-b border-input bg-band px-3 py-1 text-left text-xs font-semibold text-chrome";

function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

function Diagnoses({ diagnoses }: { diagnoses: PendingVisit["diagnoses"] }) {
  if (diagnoses.length === 0) {
    return (
      <p className="text-xs text-muted-foreground touch:text-sm">
        None recorded
      </p>
    );
  }

  return (
    <ul aria-label="Diagnoses" className="flex min-w-0 flex-wrap gap-1">
      {diagnoses.map((diagnosis) => (
        <li
          key={diagnosis.id}
          className="border border-border bg-muted px-1.5 py-0.5 text-xs whitespace-normal"
        >
          {diagnosis.category && (
            <span className="font-semibold text-muted-foreground">
              {diagnosis.category}:{" "}
            </span>
          )}
          {diagnosis.details}
        </li>
      ))}
    </ul>
  );
}

/** One visit in the queue: who, when, why, and its pending orders. */
function VisitOrders({ visit }: { visit: PendingVisit }) {
  return (
    <AppPanel
      title={
        <span className="flex items-center gap-2">
          <PatientPhoto
            pictureUrl={visit.patientImageUrl}
            size={28}
            className="border border-band-border"
          />
          <Link
            href={paths.patientDetail(visit.patientId)}
            className="hover:underline"
          >
            {visit.patientName}
          </Link>
        </span>
      }
      description={
        <span className="flex flex-wrap items-center gap-x-2 tabular-nums">
          <PatientCode
            villageCode={visit.villageCode}
            villageColorHex={visit.villageColorHex}
            id={visit.patientId}
          />
          <span aria-hidden>·</span>
          <span>Visit {formatVisitDate(visit.visitDate)}</span>
          <span aria-hidden>·</span>
          <span>{plural(visit.orders.length, "order")}</span>
        </span>
      }
      flush
    >
      {/* Check before dispensing: the allergy band is never collapsed. */}
      <AllergyFlag
        allergy={visit.drugAllergy}
        variant="full"
        className="border-t-0"
      />
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 border-b border-border px-3 py-1.5">
        <span className="text-xs font-semibold text-muted-foreground touch:text-sm">
          Diagnoses
        </span>
        <Diagnoses diagnoses={visit.diagnoses} />
      </div>
      <table className="w-full text-sm max-sm:block">
        <thead className="max-sm:hidden">
          <tr>
            <th className={cn(headClass, "w-[22%]")}>Medication</th>
            <th className={cn(headClass, "w-28 text-right")}>Quantity</th>
            <th className={cn(headClass, "w-[30%]")}>Dispense from</th>
            <th className={headClass}>Instructions</th>
            <th className={cn(headClass, "w-48")}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="max-sm:block">
          {visit.orders.map((order) => (
            <PendingOrderItem key={order.id} order={order} />
          ))}
        </tbody>
      </table>
    </AppPanel>
  );
}

/** The pharmacist's queue: pending orders by visit, oldest first. */
function OrdersBasePage() {
  const {
    data: visits,
    isLoading,
    isError,
    refetch,
  } = trpc.ordersRouter.listPending.useQuery();

  const hasVisits = Boolean(visits && visits.length > 0);
  const orderCount =
    visits?.reduce((total, visit) => total + visit.orders.length, 0) ?? 0;
  const patientCount = new Set(visits?.map((visit) => visit.patientId)).size;

  return (
    <div className="flex flex-col gap-3">
      <PageTitle title="Orders" />
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: paths.home() },
          { label: "Orders" },
        ]}
        title="Orders"
        description={
          hasVisits
            ? `${plural(orderCount, "order")} to dispense for ${plural(patientCount, "patient")}, oldest visit first`
            : undefined
        }
        className="mb-0"
      />
      <div
        className={
          hasVisits ? "flex flex-col gap-3" : "border border-border bg-card"
        }
      >
        <QueryStateView
          isLoading={isLoading}
          isError={isError}
          isEmpty={!hasVisits}
          loadingMessage="Loading orders…"
          emptyMessage={EMPTY_MESSAGE}
          onRetry={refetch}
        >
          {visits?.map((visit) => (
            <VisitOrders key={visit.visitId} visit={visit} />
          ))}
        </QueryStateView>
      </div>
    </div>
  );
}

export default OrdersBasePage;
