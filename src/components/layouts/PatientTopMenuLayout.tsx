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
  // Start loading the roster as soon as the user shows intent to search, not
  // on page mount: most page loads never touch the search box.
  const [searchActive, setSearchActive] = useState(false);
  const debouncedSearchText = useDebounce(searchText, 300);
  const {
    data: patients,
    isLoading,
    isError,
    refetch,
  } = trpc.patientsRouter.listWithLatestVisit.useQuery(undefined, {
    // This layout renders on many patient pages purely to power the search
    // box. Loading the entire patient roster (and building the MiniSearch
    // index over it) on every page load is wasted work while nobody is
    // searching, so wait until search is focused or has text.
    enabled: searchActive || searchText.trim().length > 0,
    // Shares the list page's cache and isn't refetched just because the search
    // observer mounted; edits invalidate this query explicitly.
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
    <div className="min-h-screen flex flex-col">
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
