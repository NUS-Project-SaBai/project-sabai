import Link from "next/link";
import { cn } from "cn";
import { trpc } from "@/utils/trpc";
import { paths } from "@/utils/paths";
import LoadingSpinner from "@/components/LoadingSpinner";
import { queryView } from "@/lib/machines/queryView";
import { AppPanel } from "@/components/app/AppPanel";
import {
  computeBmi,
  formatBloodPressure,
  formatDiabetes,
} from "@/lib/utils/vitals";

type Value = string | number | null | undefined;

const isMissing = (value: Value) =>
  value === null || value === undefined || value === "" || value === "-";

/** A reading with its unit, or "–" when it wasn't taken. */
const show = (value: Value, unit?: string) =>
  isMissing(value) ? "–" : unit ? `${value} ${unit}` : String(value);

type SummaryRow = {
  label: string;
  value: string;
  alert?: boolean;
  mono?: boolean;
};

function SummaryGrid({ rows }: { rows: SummaryRow[] }) {
  return (
    <dl className="grid grid-cols-2 sm:grid-cols-4">
      {rows.map((row) => (
        <div
          key={row.label}
          className="min-w-0 border-r border-b border-border px-2 py-1.5"
        >
          <dt className="text-xs font-semibold text-muted-foreground">
            {row.label}
          </dt>
          <dd
            className={cn(
              "font-semibold break-words tabular-nums",
              row.mono && "font-mono",
              row.alert && "font-bold text-destructive",
            )}
          >
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Note({ label, value }: { label: string; value: Value }) {
  return (
    <div className="border-b border-border px-2 py-1.5 last:border-b-0">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="whitespace-pre-wrap">{show(value)}</p>
    </div>
  );
}

function GroupHeading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="border-b border-border bg-stripe px-2 py-1 text-xs font-semibold text-foreground">
      {children}
    </h3>
  );
}

function EmptyLine({ children }: { children: React.ReactNode }) {
  return <p className="px-3 py-2 text-sm text-muted-foreground">{children}</p>;
}

/** A reading that failed to load: never shown as "not recorded". */
function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <p
      role="alert"
      className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2 text-sm font-semibold text-destructive"
    >
      {what} for this visit could not be loaded.
      <button
        type="button"
        onClick={onRetry}
        className="font-semibold underline hover:no-underline"
      >
        Try again
      </button>
    </p>
  );
}

function PanelLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className="text-xs font-semibold text-primary hover:underline touch:text-sm"
    >
      {children}
    </Link>
  );
}

/**
 * Read-only vitals and vision recorded for the visit, beside the consult form
 * for the doctor to refer to. Collapsing a panel leaves its key readings in
 * the header.
 */
export function VisitSummaryPanel({
  visitId,
  patientId,
}: {
  visitId: number;
  /** Adds "Edit vitals" / "Edit vision" links to those stations. */
  patientId?: number;
}) {
  const vitalsQuery = trpc.vitalsRouter.getByVisitId.useQuery({ visitId });
  const eyesightQuery = trpc.eyesightRouter.getByVisitId.useQuery({ visitId });
  // `null` is "not recorded"; a failed load is an error, never "not recorded".
  const vitalsView = queryView(vitalsQuery, () => false);
  const eyesightView = queryView(eyesightQuery, () => false);

  if (vitalsView.status === "pending" || eyesightView.status === "pending") {
    return <LoadingSpinner message="Loading vitals..." className="p-6" />;
  }

  const vitals = vitalsView.status === "ready" ? vitalsView.data : null;
  const eyesight = eyesightView.status === "ready" ? eyesightView.data : null;
  const vitalsFailed = vitalsView.status === "error";
  const eyesightFailed = eyesightView.status === "error";

  const bloodPressure = vitals
    ? formatBloodPressure(vitals.systolic, vitals.diastolic).replaceAll(
        "-",
        "–",
      )
    : "–";
  const bmi = vitals
    ? computeBmi(vitals.height ?? null, vitals.weight ?? null)
    : null;

  const vitalsSummary = vitalsFailed
    ? "Couldn't load"
    : vitals
      ? [
          bloodPressure !== "–" && `BP ${bloodPressure}`,
          !isMissing(vitals.heartRate) && `HR ${vitals.heartRate}`,
          !isMissing(vitals.temperature) && `${vitals.temperature} °C`,
          vitals.diabetesMellitus === true && "Diabetic",
        ]
          .filter(Boolean)
          .join(" · ") || "No readings"
      : "Not recorded";

  const visionSummary = eyesightFailed
    ? "Couldn't load"
    : eyesight
      ? `R ${show(eyesight.rightEyeDegree)} · L ${show(eyesight.leftEyeDegree)}`
      : "Not recorded";

  return (
    <>
      <AppPanel
        title="Vitals"
        description={vitalsSummary}
        collapsible
        defaultOpen
        collapseKey="consult-vitals"
        flush
        actions={
          patientId !== undefined && (
            <PanelLink href={paths.vitalsDetail(patientId)}>
              {vitals || vitalsFailed ? "Edit vitals →" : "Record vitals →"}
            </PanelLink>
          )
        }
      >
        {vitalsFailed ? (
          <LoadError what="Vitals" onRetry={() => void vitalsQuery.refetch()} />
        ) : !vitals ? (
          <EmptyLine>No vitals recorded for this visit.</EmptyLine>
        ) : (
          <>
            <section aria-label="Anthropometric">
              <GroupHeading>Anthropometric</GroupHeading>
              <SummaryGrid
                rows={[
                  { label: "Height", value: show(vitals.height, "cm") },
                  { label: "Weight", value: show(vitals.weight, "kg") },
                  {
                    label: "BMI",
                    value: bmi && !Number.isNaN(Number(bmi)) ? bmi : "–",
                  },
                ]}
              />
            </section>
            <section aria-label="Cardiovascular / General">
              <GroupHeading>Cardiovascular / General</GroupHeading>
              <SummaryGrid
                rows={[
                  {
                    label: "BP",
                    value:
                      bloodPressure === "–" ? "–" : `${bloodPressure} mmHg`,
                  },
                  { label: "Heart rate", value: show(vitals.heartRate, "bpm") },
                  {
                    label: "Temperature",
                    value: show(vitals.temperature, "°C"),
                  },
                  {
                    label: "Hemocue Hb",
                    value: show(vitals.hemocueCount, "g/dL"),
                  },
                ]}
              />
            </section>
            <section aria-label="Metabolic">
              <GroupHeading>Metabolic</GroupHeading>
              <SummaryGrid
                rows={[
                  {
                    label: "Non-fasting BG",
                    value: show(vitals.bloodGlucoseNonFasting, "mmol/L"),
                  },
                  {
                    label: "Fasting BG",
                    value: show(vitals.bloodGlucoseFasting, "mmol/L"),
                  },
                  { label: "HbA1c", value: show(vitals.hba1c, "%") },
                  {
                    label: "Diabetes",
                    value: formatDiabetes(vitals.diabetesMellitus ?? null),
                    alert: vitals.diabetesMellitus === true,
                  },
                ]}
              />
            </section>
            <Note label="Urinalysis" value={vitals.urineTest} />
            <Note label="Additional clinical remarks" value={vitals.others} />
          </>
        )}
      </AppPanel>

      <AppPanel
        title="Vision"
        description={visionSummary}
        collapsible
        defaultOpen
        collapseKey="consult-vision"
        flush
        actions={
          patientId !== undefined && (
            <PanelLink href={paths.visionUpdateVision(patientId)}>
              {eyesight || eyesightFailed ? "Edit vision →" : "Record vision →"}
            </PanelLink>
          )
        }
      >
        {eyesightFailed ? (
          <LoadError
            what="Vision"
            onRetry={() => void eyesightQuery.refetch()}
          />
        ) : !eyesight ? (
          <EmptyLine>No vision recorded for this visit.</EmptyLine>
        ) : (
          <SummaryGrid
            rows={[
              {
                label: "Right eye",
                value: show(eyesight.rightEyeDegree),
                mono: true,
              },
              {
                label: "Left eye",
                value: show(eyesight.leftEyeDegree),
                mono: true,
              },
              {
                label: "Right pinhole",
                value: show(eyesight.rightEyePinhole),
                mono: true,
              },
              {
                label: "Left pinhole",
                value: show(eyesight.leftEyePinhole),
                mono: true,
              },
            ]}
          />
        )}
      </AppPanel>
    </>
  );
}
