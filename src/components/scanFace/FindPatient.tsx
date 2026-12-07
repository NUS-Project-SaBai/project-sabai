import { useMemo, useState } from "react";
import { AppPanel } from "@/components/app/AppPanel";
import { trpc } from "@/utils/trpc";
import useDebounce from "@/hooks/useDebounce";
import { createPatientSearch } from "@/lib/utils/patient-search";
import DuplicateVisitModal from "./DuplicateVisitModal";
import {
  PatientResultRow,
  PatientSearchBox,
  ResultMessage,
  StartVisitButton,
} from "./PatientResultList";
import { useStartVisit } from "./useStartVisit";

const MAX_RESULTS = 10;

/**
 * Start a visit without the camera: find the patient by name, patient ID or
 * ID number (the same index as the app bar search).
 */
export default function FindPatient() {
  const [searchText, setSearchText] = useState("");
  const debouncedSearchText = useDebounce(searchText, 200);
  const {
    data: patients,
    isLoading,
    isError,
  } = trpc.patientsRouter.listWithLatestVisit.useQuery();
  const visit = useStartVisit();

  const searchPatients = useMemo(
    () => createPatientSearch(patients ?? []),
    [patients],
  );
  const results = useMemo(
    () => searchPatients(debouncedSearchText).slice(0, MAX_RESULTS),
    [searchPatients, debouncedSearchText],
  );

  function renderResults() {
    if (!debouncedSearchText.trim()) return null;
    if (isError) {
      return (
        <ResultMessage tone="error">
          Could not load patients. Please try again.
        </ResultMessage>
      );
    }
    if (isLoading) return <ResultMessage>Loading patients…</ResultMessage>;
    if (results.length === 0) {
      return (
        <ResultMessage>
          No patients match &ldquo;{debouncedSearchText.trim()}&rdquo;.
        </ResultMessage>
      );
    }
    return (
      <ul aria-label="Patients found" className="divide-y divide-border">
        {results.map((patient) => (
          <PatientResultRow
            key={patient.id}
            patient={patient}
            action={
              <StartVisitButton
                patient={patient}
                onStart={() => visit.start(patient)}
                disabled={visit.busy}
                starting={visit.startingId === patient.id}
                started={visit.startedIds.has(patient.id)}
              />
            }
          />
        ))}
      </ul>
    );
  }

  const body = renderResults();
  const confirmationName = patients?.find(
    (patient) => patient.id === visit.confirmation?.patientId,
  )?.name;

  return (
    <AppPanel
      title="Find patient"
      description="Start a visit without a photo"
      flush
    >
      <div className="p-3">
        <PatientSearchBox
          value={searchText}
          onChange={setSearchText}
          placeholder="Name, patient ID or ID number"
          label="Search patients to start a visit"
        />
      </div>
      {body ? <div className="border-t border-border">{body}</div> : null}
      <DuplicateVisitModal
        confirmation={visit.confirmation}
        patientName={confirmationName}
        prompt="Start another visit anyway?"
        onCancel={visit.dismiss}
        onConfirm={visit.confirm}
        confirmLabel={visit.isCreating ? "Starting…" : undefined}
        confirmDisabled={visit.isCreating}
      />
    </AppPanel>
  );
}
