import PatientSearchResultItem from "@/components/interactive/PatientSearchResultItem";
import type { SaBaiAPIEndpointsPatientsListGetItem } from "@sabai/sdk/types";

interface PatientSearchResultsProps {
  searchText: string;
  filteredPatients: SaBaiAPIEndpointsPatientsListGetItem[];
  isLoading: boolean;
  isRefetching: boolean;
  isError?: boolean;
  onSelect: () => void;
  getPatientLink?: (patientId: string) => string;
}

export default function PatientSearchResults({
  searchText,
  filteredPatients,
  isLoading,
  isRefetching,
  isError = false,
  onSelect,
  getPatientLink,
}: PatientSearchResultsProps) {
  if (searchText.trim() === "") {
    return null;
  }

  return (
    <div className="absolute top-full left-0 right-0 px-2 py-1 bg-neutral-50 border border-neutral-100 rounded-md shadow-lg">
      {isLoading || isRefetching ? (
        <p className="text-sm text-neutral-500">Loading patients...</p>
      ) : isError ? (
        <p className="text-sm text-red-500">
          Unable to load patients. Please try again.
        </p>
      ) : filteredPatients.length === 0 ? (
        <p className="text-sm text-neutral-500">No matching patients found.</p>
      ) : (
        <div className="flex flex-col gap-1 max-h-[77vh] overflow-y-auto">
          {filteredPatients.map((patient) => (
            <PatientSearchResultItem
              key={patient.id}
              patient={patient}
              onSelect={onSelect}
              linkPath={getPatientLink?.(patient.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
