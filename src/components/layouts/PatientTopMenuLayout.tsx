import { ReactNode, useMemo, useState } from "react";
import SearchInput from "@/components/interactive/inputs/SearchInput";
import { trpc } from "@/utils/trpc";
import PatientSearchResults from "@/components/interactive/PatientSearchResults";
import useDebounce from "@/hooks/useDebounce";
import { createPatientSearch } from "@/lib/utils/patient-search";

interface PatientTopMenuLayoutProps {
  children: ReactNode;
  getPatientLink?: (patientId: number) => string;
}

export default function PatientTopMenuLayout({
  children,
  getPatientLink,
}: PatientTopMenuLayoutProps) {
  const [searchText, setSearchText] = useState("");
  const [searchActive, setSearchActive] = useState(false);
  const debouncedSearchText = useDebounce(searchText, 300);
  const {
    data: patients,
    isLoading,
    isError,
    refetch,
  } = trpc.patientsRouter.listWithLatestVisit.useQuery(undefined, {
    // Most page loads never search, so only load the roster once they might.
    enabled: searchActive || searchText.trim().length > 0,
    // Don't refetch on mount; edits invalidate this query explicitly.
    staleTime: 60_000,
  });

  const searchPatients = useMemo(
    () => createPatientSearch(patients ?? []),
    [patients],
  );
  const filteredPatients = useMemo(
    () => searchPatients(debouncedSearchText),
    [searchPatients, debouncedSearchText],
  );

  return (
    <div className="min-h-dvh flex flex-col">
      <div className="sticky top-0 z-1">
        <div className="relative flex flex-row p-2 bg-neutral-75 shadow-lg">
          <SearchInput
            searchText={searchText}
            setSearchText={setSearchText}
            onFocus={() => setSearchActive(true)}
          />
          <PatientSearchResults
            searchText={debouncedSearchText}
            filteredPatients={filteredPatients}
            isLoading={isLoading}
            isError={isError}
            onSelect={() => setSearchText("")}
            getPatientLink={getPatientLink}
            onRetry={refetch}
          />
        </div>
      </div>
      <div className="flex-1">{children}</div>
    </div>
  );
}
