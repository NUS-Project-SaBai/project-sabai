import toast from "react-hot-toast";
import { Pencil } from "lucide-react";
import { cn } from "cn";
import { trpc } from "@/utils/trpc";
import LoadingSpinner from "@/components/LoadingSpinner";
import QueryStateView, {
  StaleDataNotice,
} from "@/components/interactive/QueryStateView";
import { queryView } from "@/lib/machines/queryView";
import { AppPanel } from "@/components/app/AppPanel";
import { Button } from "@/components/ui/button";
import { formatShortVisitDate } from "@/lib/utils/visit";
import type { ConsultWithDiagnoses } from "@/types/consults";
import { isWithinConsultEditWindow } from "@/lib/utils/consult";

/**
 * A single labelled block of read-only consult text. Renders nothing when the
 * value is empty so blank optional fields don't clutter the card.
 */
function Field({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="break-words whitespace-pre-wrap">{value}</p>
    </div>
  );
}

type ConsultCardProps = {
  consult: ConsultWithDiagnoses;
  editingId: number | null;
  onEdit: (consult: ConsultWithDiagnoses) => void;
};

/**
 * One saved consult: its date, notes, and diagnoses. Edit works only for the
 * doctor who wrote it within 24 hours; otherwise it explains why in a toast.
 */
function ConsultCard({ consult, editingId, onEdit }: ConsultCardProps) {
  const editable = consult.isAuthor && isWithinConsultEditWindow(consult.date);
  const isBeingEdited = editingId === consult.id;
  const disabledReason = !consult.isAuthor
    ? "Only the doctor who wrote this consult can edit it."
    : "This consult can no longer be edited (24-hour window has passed).";

  const handleEditClick = () => {
    if (!editable) {
      toast.error(disabledReason);
      return;
    }
    onEdit(consult);
  };

  return (
    <article
      aria-current={isBeingEdited || undefined}
      className={cn(
        "flex flex-col gap-2 border-b border-border px-3 py-2 last:border-b-0",
        isBeingEdited && "border-l-4 border-l-primary bg-accent/40",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-muted-foreground tabular-nums touch:text-sm">
          {formatShortVisitDate(consult.date)}
          {isBeingEdited && (
            <span className="ml-2 border border-band-border bg-banner px-1.5 py-0.5 text-chrome">
              Editing
            </span>
          )}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleEditClick}
          title={editable ? "Edit consult" : disabledReason}
          aria-disabled={!editable || undefined}
          className={cn(!editable && "cursor-not-allowed opacity-50")}
        >
          <Pencil aria-hidden="true" />
          Edit
        </Button>
      </div>

      <Field label="Past Medical History" value={consult.pastMedicalHistory} />
      <Field label="Consultation" value={consult.consultation} />

      {consult.diagnoses.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-muted-foreground">
            Diagnoses
          </p>
          <ul className="mt-0.5 flex flex-col gap-0.5">
            {consult.diagnoses.map((d) => (
              <li key={d.id} className="break-words">
                <span className="font-semibold">{d.category ?? "–"}:</span>{" "}
                {d.details}
              </li>
            ))}
          </ul>
        </div>
      )}

      <Field label="Plan" value={consult.treatmentPlan} />
      <Field label="Remarks" value={consult.remarks} />
    </article>
  );
}

/** "Today 14:30 · Hypertension, Diabetes" for the collapsed header. */
function latestSummary(consults: ConsultWithDiagnoses[]) {
  const latest = consults[0];
  const categories = [
    ...new Set(latest.diagnoses.map((d) => d.category).filter(Boolean)),
  ];
  return [formatShortVisitDate(latest.date), categories.join(", ")]
    .filter(Boolean)
    .join(" · ");
}

type PreviousConsultsProps = {
  visitId: number;
  editingId: number | null;
  onEdit: (consult: ConsultWithDiagnoses) => void;
};

/**
 * Consults already saved for this visit (a visit can accumulate several),
 * most recent first, in a panel collapsed by default with the latest one
 * summarised in its header.
 */
export function PreviousConsults({
  visitId,
  editingId,
  onEdit,
}: PreviousConsultsProps) {
  const query = trpc.consultsRouter.getByVisitId.useQuery({ visitId });
  const view = queryView(query);

  switch (view.status) {
    case "pending":
      return (
        <LoadingSpinner
          message="Loading previous consults..."
          className="p-6"
        />
      );
    case "error":
      // Not "no consults": the doctor must know earlier notes may exist.
      return (
        <AppPanel title="Previous consults" flush>
          <QueryStateView
            query={query}
            emptyMessage=""
            errorMessage="Previous consults could not be loaded. Check the connection and try again."
            onRetry={() => void query.refetch()}
          >
            {() => null}
          </QueryStateView>
        </AppPanel>
      );
    case "empty":
      return null;
    case "ready":
      break;
  }
  const consults = view.data;

  return (
    <AppPanel
      title={`Previous consults (${consults.length})`}
      description={
        <span className="line-clamp-1">{latestSummary(consults)}</span>
      }
      collapsible
      collapseKey="previous-consults"
      flush
    >
      {view.refreshError !== undefined ? (
        <StaleDataNotice onRetry={() => void query.refetch()} />
      ) : null}
      {consults.map((consult) => (
        <ConsultCard
          key={consult.id}
          consult={consult}
          editingId={editingId}
          onEdit={onEdit}
        />
      ))}
    </AppPanel>
  );
}
