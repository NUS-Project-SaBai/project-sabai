import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";
import { Search, X } from "lucide-react";
import { cn } from "cn";
import { trpc } from "@/utils/trpc";
import useDebounce from "@/hooks/useDebounce";
import { createPatientSearch } from "@/lib/utils/patient-search";
import PatientSearchResults, {
  MAX_VISIBLE_RESULTS,
} from "@/components/interactive/PatientSearchResults";

interface PatientSearchProps {
  getPatientLink?: (patientId: number) => string;
  placeholder?: string;
  className?: string;
}

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
}

/**
 * The app bar's patient search: name, ID (PC0012, pc12, 12) or ID number.
 * `/` or Ctrl/⌘+K focuses it; ↑/↓ move, Enter opens, Esc clears.
 */
export default function PatientSearch({
  getPatientLink,
  placeholder = "Search patients…",
  className,
}: PatientSearchProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [searchText, setSearchText] = useState("");
  const [searchActive, setSearchActive] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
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
  const visibleCount = Math.min(filteredPatients.length, MAX_VISIBLE_RESULTS);
  const highlighted = Math.min(activeIndex, Math.max(visibleCount - 1, 0));

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const isShortcut =
        (event.key === "k" && (event.metaKey || event.ctrlKey)) ||
        (event.key === "/" && !isTypingTarget(event.target));
      if (isShortcut) {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const clear = () => {
    setSearchText("");
    setActiveIndex(0);
  };

  const showResults = debouncedSearchText.trim() !== "";

  return (
    <div className={cn("relative min-w-0", className)}>
      <div className="flex h-9 items-center border border-chrome-hover bg-white text-foreground focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-white touch:h-11">
        <Search
          aria-hidden
          className="ml-2.5 size-4 shrink-0 text-muted-foreground"
        />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-label="Search patients"
          aria-expanded={showResults}
          aria-controls="patient-search-results"
          aria-keyshortcuts="/ Control+K"
          autoComplete="off"
          enterKeyHint="go"
          className="h-full min-w-0 flex-1 bg-transparent px-2 text-sm outline-none placeholder:text-muted-foreground touch:text-base [&::-webkit-search-cancel-button]:hidden"
          placeholder={placeholder}
          value={searchText}
          onFocus={() => setSearchActive(true)}
          onChange={(event) => {
            setSearchText(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              clear();
            } else if (event.key === "ArrowDown") {
              event.preventDefault();
              setActiveIndex(Math.min(highlighted + 1, visibleCount - 1));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActiveIndex(Math.max(highlighted - 1, 0));
            } else if (event.key === "Enter" && visibleCount > 0) {
              event.preventDefault();
              const patient = filteredPatients[highlighted];
              const href =
                getPatientLink?.(patient.id) ?? `/patient/${patient.id}`;
              clear();
              inputRef.current?.blur();
              void router.push(href);
            }
          }}
        />
        {searchText ? (
          <button
            type="button"
            onClick={() => {
              clear();
              inputRef.current?.focus();
            }}
            className="flex size-9 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground touch:size-11"
          >
            <X aria-hidden className="size-4" />
            <span className="sr-only">Clear search</span>
          </button>
        ) : (
          <kbd className="mr-2 hidden border border-border bg-muted px-1.5 font-mono text-xs text-muted-foreground sm:block touch:hidden">
            /
          </kbd>
        )}
      </div>
      <PatientSearchResults
        searchText={debouncedSearchText}
        filteredPatients={filteredPatients}
        isLoading={isLoading}
        isError={isError}
        onSelect={clear}
        getPatientLink={getPatientLink}
        onRetry={refetch}
        activeIndex={highlighted}
      />
    </div>
  );
}
