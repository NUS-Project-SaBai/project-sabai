import PatientSearchResultItem from "@/components/interactive/PatientSearchResultItem";
import { PatientsRouterListWithLatestVisitItem } from "@/utils/trpc-types";

interface PatientSearchResultsProps {
  searchText: string;
  filteredPatients: PatientsRouterListWithLatestVisitItem[];
  isLoading: boolean;
  isError: boolean;
  onSelect: () => void;
  getPatientLink?: (patientId: number) => string;
}

/** Cap the search dropdown render so typing can't block on a huge roster. */
const MAX_VISIBLE_RESULTS = 25;

export default function PatientSearchResults({
  searchText,
  filteredPatients,
  isLoading,
  isError,
  onSelect,
  getPatientLink,
}: PatientSearchResultsProps) {
  if (searchText.trim() === "") {
    return null;
  }

  const visiblePatients = filteredPatients.slice(0, MAX_VISIBLE_RESULTS);
  const hiddenCount = filteredPatients.length - visiblePatients.length;

  return (
    <div className="absolute top-full left-0 right-0 px-2 py-1 bg-neutral-50 border border-neutral-100 rounded-md shadow-lg">
      {isError && filteredPatients.length === 0 ? (
        <p className="text-sm text-red-500">
          Unable to load patients. Please try again.
        </p>
      ) : isLoading && filteredPatients.length === 0 ? (
        <p className="text-sm text-neutral-500">Loading patients...</p>
      ) : filteredPatients.length === 0 ? (
        <p className="text-sm text-neutral-500">No matching patients found.</p>
      ) : (
        <div className="flex flex-col gap-1 max-h-[77vh] overflow-y-auto">
          {visiblePatients.map((patient) => (
            <PatientSearchResultItem
              key={patient.id}
              patient={patient}
              onSelect={onSelect}
              linkPath={getPatientLink?.(patient.id)}
            />
          ))}
          {hiddenCount > 0 && (
            <p className="px-2 py-1 text-xs text-neutral-500">
              {hiddenCount} more match{hiddenCount === 1 ? "" : "es"} — keep
              typing to narrow the results.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
