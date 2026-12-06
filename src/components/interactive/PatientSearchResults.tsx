import PatientSearchResultItem from "@/components/interactive/PatientSearchResultItem";
import QueryStateView from "@/components/interactive/QueryStateView";
import { PatientsRouterListWithLatestVisitItem } from "@/utils/trpc-types";

interface PatientSearchResultsProps {
  searchText: string;
  filteredPatients: PatientsRouterListWithLatestVisitItem[];
  isLoading: boolean;
  isError: boolean;
  onSelect: () => void;
  getPatientLink?: (patientId: number) => string;
  onRetry?: () => void;
  /** The result Enter would open. */
  activeIndex?: number;
}

/** Cap the search dropdown render so typing can't block on a huge roster. */
export const MAX_VISIBLE_RESULTS = 25;

export default function PatientSearchResults({
  searchText,
  filteredPatients,
  isLoading,
  isError,
  onSelect,
  getPatientLink,
  onRetry,
  activeIndex = -1,
}: PatientSearchResultsProps) {
  if (searchText.trim() === "") {
    return null;
  }

  const visiblePatients = filteredPatients.slice(0, MAX_VISIBLE_RESULTS);
  const hiddenCount = filteredPatients.length - visiblePatients.length;

  return (
    <div
      id="patient-search-results"
      className="absolute top-full right-0 left-0 z-40 mt-1 border border-border bg-popover text-popover-foreground shadow-lg max-sm:fixed max-sm:top-[var(--app-header-h)] max-sm:mt-0"
    >
      <QueryStateView
        isLoading={isLoading && filteredPatients.length === 0}
        isError={isError && filteredPatients.length === 0}
        isEmpty={filteredPatients.length === 0}
        emptyMessage="No matching patients found."
        loadingMessage="Loading patients…"
        onRetry={onRetry}
      >
        <ul className="max-h-[70dvh] divide-y divide-border overflow-y-auto">
          {visiblePatients.map((patient, index) => (
            <li key={patient.id}>
              <PatientSearchResultItem
                patient={patient}
                onSelect={onSelect}
                linkPath={getPatientLink?.(patient.id)}
                active={index === activeIndex}
              />
            </li>
          ))}
        </ul>
        {hiddenCount > 0 && (
          <p className="border-t px-3 py-1.5 text-xs text-muted-foreground">
            {hiddenCount} more match{hiddenCount === 1 ? "" : "es"}. Keep typing
            to narrow the results.
          </p>
        )}
      </QueryStateView>
    </div>
  );
}
