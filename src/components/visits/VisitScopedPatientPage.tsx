import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/router";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import LoadingSpinner from "@/components/LoadingSpinner";
import { RHFDropdown } from "@/components/interactive/RHF/RHFDropdown";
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
   * How the visit dropdown is seeded:
   * - `"single"` auto-selects only when the patient has exactly one visit.
   * - `"first"` selects the first (newest) visit whenever none is selected,
   *   while keeping a manual choice that still exists across refetches.
   */
  autoSelect: "single" | "first";
  /**
   * The page body. Receives the loaded patient and the selected visit, or
   * `null` when the patient has visits but none is selected yet.
   */
  children: (
    patient: VisitScopedPatient,
    selectedVisit: VisitScopedVisit | null,
  ) => ReactNode;
  /** Amber message shown when the patient has no visits. */
  emptyVisitsMessage?: string;
  /** Page breadcrumbs/title, rendered above the visit card. */
  header?: (patient: VisitScopedPatient) => ReactNode;
  /** Override the container width (defaults to the chart-aware max width). */
  containerClassName?: string;
}

/**
 * Shared scaffold for the visit-scoped clinical pages (`consults`, `dental`,
 * `vitals`, `vision`). Owns the patient/visit queries, the visit dropdown and
 * its auto-selection, the loading/not-found/error states and the "no visits"
 * message. Pages supply their breadcrumbs/title via `header` and their form (or
 * a "choose a visit" placeholder) via `children`.
 */
export function VisitScopedPatientPage(props: VisitScopedPatientPageProps) {
  const router = useRouter();

  // Wait for the router before mounting the content so the queries are not
  // called with a placeholder patient id.
  if (!router.isReady) {
    return (
      <LoadingSpinner
        message="Loading patient and visits..."
        className="p-12"
      />
    );
  }

  return <VisitScopedPatientPageContent {...props} />;
}

function VisitScopedPatientPageContent({
  patientId,
  autoSelect,
  children,
  emptyVisitsMessage = "No visits found for this patient. Please create a visit first.",
  header,
  containerClassName = "w-full max-w-5xl has-[[data-growth-chart]]:max-w-7xl",
}: VisitScopedPatientPageProps) {
  // A small form just for the visit selector so it can use `RHFDropdown`.
  const visitForm = useForm<{ visitSelect: string }>({
    defaultValues: { visitSelect: "" },
  });
  const { setValue, getValues } = visitForm;

  const selectedVisitValue = useWatch({
    control: visitForm.control,
    name: "visitSelect",
  });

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
        setValue("visitSelect", visits[0].id.toString());
      }
      return;
    }

    // "first": keep a manual choice that is still valid, otherwise pick the
    // newest visit.
    const current = getValues("visitSelect");
    if (!visits.some((visit) => visit.id.toString() === current)) {
      setValue("visitSelect", visits[0]?.id.toString() ?? "");
    }
  }, [visits, autoSelect, getValues, setValue]);

  if (patientQuery.isLoading || visitsQuery.isLoading) {
    return (
      <LoadingSpinner
        message="Loading patient and visits..."
        className="p-12"
      />
    );
  }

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
    <div className="min-h-screen flex-1 bg-slate-50 p-8">
      <div className={containerClassName}>
        {header?.(patient)}

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 bg-slate-50/50 p-6">
            {hasVisits ? (
              <FormProvider {...visitForm}>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-center">
                  <div className="w-full max-w-md">
                    <RHFDropdown
                      name="visitSelect"
                      label="Choose visit"
                      placeholder="Select a visit"
                      dropdownOptions={(visits ?? []).map((visit) => ({
                        label: formatVisitDate(visit.date),
                        value: visit.id.toString(),
                      }))}
                    />
                  </div>
                  <div className="text-center text-sm text-slate-600">
                    Filling up record for visit on{" "}
                    <span className="font-semibold text-slate-900">
                      {selectedVisit
                        ? formatVisitDate(selectedVisit.date)
                        : "-"}
                    </span>
                  </div>
                </div>
              </FormProvider>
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

/** Dashed placeholder shown when a patient has visits but none is selected. */
export function VisitPlaceholder({ message }: { message: string }) {
  return (
    <div className="text-center py-12 text-slate-400 font-medium border-2 border-dashed border-slate-200 rounded-xl">
      {message}
    </div>
  );
}
