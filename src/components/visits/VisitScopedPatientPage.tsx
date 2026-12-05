import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/router";
import { useSelector } from "@tanstack/react-form";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useAppForm } from "@/components/form/app-form";
import { formatVisitDate } from "@/lib/utils/visit";
import { trpc, type RouterOutput } from "@/utils/trpc";

export type VisitScopedPatient = NonNullable<
  RouterOutput["patientsRouter"]["getById"]
>;
export type VisitScopedVisit =
  RouterOutput["visitsRouter"]["getByPatientId"][number];

export interface VisitScopedPatientPageProps {
  patientId: number;
  /**
   * `"single"` selects the visit only when there is exactly one; `"first"`
   * selects the newest visit unless a still-existing visit is already chosen.
   */
  autoSelect: "single" | "first";
  /** Receives `null` while no visit is selected. */
  children: (
    patient: VisitScopedPatient,
    selectedVisit: VisitScopedVisit | null,
  ) => ReactNode;
  emptyVisitsMessage: string;
  header: (patient: VisitScopedPatient) => ReactNode;
  containerClassName?: string;
}

const loadingSpinner = (
  <LoadingSpinner message="Loading patient and visits..." className="p-12" />
);

/**
 * Patient and visit-picker scaffold shared by the consult, dental, vitals and
 * vision pages.
 */
export function VisitScopedPatientPage(props: VisitScopedPatientPageProps) {
  const router = useRouter();

  // Don't query with the placeholder id from before the router is ready.
  if (!router.isReady) return loadingSpinner;

  return <VisitScopedPatientPageContent {...props} />;
}

function VisitScopedPatientPageContent({
  patientId,
  autoSelect,
  children,
  emptyVisitsMessage,
  header,
  containerClassName = "w-full max-w-5xl has-[[data-growth-chart]]:max-w-7xl",
}: VisitScopedPatientPageProps) {
  const visitForm = useAppForm({ defaultValues: { visitSelect: "" } });

  const selectedVisitValue = useSelector(
    visitForm.store,
    (state) => state.values.visitSelect,
  );

  const patientQuery = trpc.patientsRouter.getById.useQuery(
    { id: patientId },
    { enabled: !!patientId },
  );
  const visitsQuery = trpc.visitsRouter.getByPatientId.useQuery(
    { patientId },
    { enabled: !!patientId },
  );

  const visits = visitsQuery.data;

  useEffect(() => {
    if (!visits) return;

    if (autoSelect === "single") {
      if (visits.length === 1) {
        visitForm.setFieldValue("visitSelect", visits[0].id.toString());
      }
      return;
    }

    const current = visitForm.getFieldValue("visitSelect");
    if (!visits.some((visit) => visit.id.toString() === current)) {
      visitForm.setFieldValue("visitSelect", visits[0]?.id.toString() ?? "");
    }
  }, [visits, autoSelect, visitForm]);

  if (patientQuery.isLoading || visitsQuery.isLoading) return loadingSpinner;

  if (patientQuery.isError || visitsQuery.isError) {
    return (
      <div className="p-8 text-center font-semibold text-red-500">
        Unable to load patient and visits. Please try again.
      </div>
    );
  }

  const patient = patientQuery.data;
  if (!patient) {
    return (
      <div className="p-8 text-center font-semibold text-red-500">
        Patient not found
      </div>
    );
  }

  const selectedVisit =
    visits?.find((visit) => visit.id.toString() === selectedVisitValue) ?? null;
  const hasVisits = !!visits && visits.length > 0;

  return (
    <div className="min-h-dvh flex-1 bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className={containerClassName}>
        {header(patient)}

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 bg-slate-50/50 p-6">
            {hasVisits ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-center">
                <div className="w-full max-w-md">
                  <visitForm.AppField name="visitSelect">
                    {(field) => (
                      <field.SelectField
                        label="Choose visit"
                        placeholder="Select a visit"
                        dropdownOptions={visits.map((visit) => ({
                          label: formatVisitDate(visit.date),
                          value: visit.id.toString(),
                        }))}
                      />
                    )}
                  </visitForm.AppField>
                </div>
                <div className="text-center text-sm text-slate-600">
                  Filling up record for visit on{" "}
                  <span className="font-semibold text-slate-900">
                    {selectedVisit ? formatVisitDate(selectedVisit.date) : "-"}
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-700">
                {emptyVisitsMessage}
              </div>
            )}
          </div>

          {hasVisits && children(patient, selectedVisit)}
        </div>
      </div>
    </div>
  );
}

export function VisitPlaceholder({ message }: { message: string }) {
  return (
    <div className="text-center py-12 text-slate-400 font-medium border-2 border-dashed border-slate-200 rounded-xl">
      {message}
    </div>
  );
}
