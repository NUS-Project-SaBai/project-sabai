import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import SearchInput from "@/components/interactive/inputs/SearchInput";
import { Button } from "@/components/interactive/Button/Button";
import { PatientPhoto } from "@/components/PatientPhoto";
import { trpc } from "@/utils/trpc";
import { Mode } from "@/types/scan";
import useDebounce from "@/hooks/useDebounce";
import { formatPatientId, formatPatientNameWithId } from "@/lib/utils/patient";
import { createPatientSearch } from "@/lib/utils/patient-search";
import { useRecentVisitGuard } from "./useRecentVisitGuard";
import DuplicateVisitModal from "./DuplicateVisitModal";
import { useRequiredVillageCode } from "./useRequiredVillageCode";
import { RegistrationRemarksField } from "./RegistrationRemarksField";

export default function LinkExistingPatient({
  imgDetails,
  setImgDetails,
  setMode,
}: {
  imgDetails: string;
  setImgDetails: React.Dispatch<React.SetStateAction<string | null>>;
  setMode: React.Dispatch<React.SetStateAction<Mode>>;
}) {
  const [searchText, setSearchText] = useState("");
  const [registrationRemarks, setRegistrationRemarks] = useState("");
  const debouncedSearchText = useDebounce(searchText, 300);

  const { selectedVillageCodeId, ensureVillageCode } = useRequiredVillageCode();
  const {
    duplicateVisitConfirmation,
    isCheckingDuplicate,
    requestConfirmation,
    confirm,
    dismiss,
  } = useRecentVisitGuard();
  const utils = trpc.useUtils();
  const {
    data: patients,
    isLoading,
    isError,
  } = trpc.patientsRouter.listWithLatestVisit.useQuery();
  const updateFaceMutation = trpc.patientsRouter.updateFace.useMutation();

  const isBusy = isCheckingDuplicate || updateFaceMutation.isPending;

  const searchPatients = useMemo(
    () => createPatientSearch(patients ?? []),
    [patients],
  );
  const filteredPatients = useMemo(
    () => searchPatients(debouncedSearchText),
    [searchPatients, debouncedSearchText],
  );

  function handleUpdateFace(patientId: number) {
    if (isCheckingDuplicate || updateFaceMutation.isPending) {
      return;
    }

    if (!ensureVillageCode()) {
      return;
    }

    void requestConfirmation(patientId, () => submitUpdateFace(patientId));
  }

  function submitUpdateFace(patientId: number) {
    if (updateFaceMutation.isPending) {
      return;
    }

    if (!ensureVillageCode() || selectedVillageCodeId === null) {
      return;
    }

    updateFaceMutation.mutate(
      {
        id: patientId,
        patientImage: imgDetails,
        villageCodeId: selectedVillageCodeId,
        registrationRemarks: registrationRemarks.trim() || undefined,
      },
      {
        onSuccess() {
          toast.success("Face updated and visit created successfully!");
          void utils.patientsRouter.invalidate();
          void utils.visitsRouter.invalidate();
          dismiss();
          setRegistrationRemarks("");
          setImgDetails(null);
          setMode(Mode.MATCHING);
        },
        onError(error) {
          console.error("Error updating patient face:", error);
          // A missing face needs a retake, not a retry, so surface it directly.
          toast.error(
            error.data?.code === "UNPROCESSABLE_CONTENT"
              ? error.message
              : "Failed to update face. Please try again.",
          );
        },
      },
    );
  }

  function renderResults() {
    const query = debouncedSearchText.trim();
    if (!query) {
      return null;
    }

    if (isLoading) {
      return <p className="mt-4 text-sm text-slate-500">Loading patients...</p>;
    }

    if (isError) {
      return (
        <p className="mt-4 text-sm text-red-600">
          Could not load patients. Please try again.
        </p>
      );
    }

    if (filteredPatients.length === 0) {
      return (
        <p className="mt-4 text-sm text-slate-500">
          No matching patients found.
        </p>
      );
    }

    return (
      <ul className="mt-4 flex max-h-[60vh] flex-col gap-2 overflow-y-auto">
        {filteredPatients.map((patient) => (
          <li
            key={patient.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2"
          >
            <div className="flex min-w-0 items-center gap-3">
              <PatientPhoto
                pictureUrl={patient.patientImageUrl}
                height={48}
                width={48}
                className="rounded-lg border border-slate-200"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900">
                  {formatPatientNameWithId(patient.id, patient.name)}
                </p>
                <p className="text-xs text-slate-500">
                  {`ID: ${formatPatientId(patient.id)}${
                    patient.identificationNumber
                      ? ` • ${patient.identificationNumber}`
                      : ""
                  }`}
                </p>
              </div>
            </div>
            <Button
              colour="emerald"
              title={
                updateFaceMutation.isPending ? "Updating..." : "Update face"
              }
              disabled={isBusy}
              onClick={() => handleUpdateFace(patient.id)}
            />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="mt-8">
      <h2 className="mb-2 text-xl font-bold text-slate-900">
        Link existing patient
      </h2>
      <p className="mb-4 text-sm text-slate-500">
        Search by patient name or ID. Updating a face replaces their photo and
        creates a visit.
      </p>
      <div className="max-w-xl space-y-4">
        <SearchInput
          searchText={searchText}
          setSearchText={setSearchText}
          placeholder="Search by name or ID"
          className="w-full"
          inputClassName="w-full px-3 py-2"
        />
        <RegistrationRemarksField
          value={registrationRemarks}
          onChange={setRegistrationRemarks}
          disabled={isBusy}
        />
      </div>
      {renderResults()}
      <div className="mt-6 flex gap-3">
        <Button
          colour="indigo"
          title="Match Instead"
          disabled={isBusy}
          onClick={() => setMode(Mode.MATCHING)}
        />
      </div>
      <DuplicateVisitModal
        confirmation={duplicateVisitConfirmation}
        prompt="Updating their face will also create another visit. Are you sure?"
        onCancel={() => {
          if (!updateFaceMutation.isPending) {
            dismiss();
          }
        }}
        onConfirm={confirm}
        confirmLabel={updateFaceMutation.isPending ? "Updating..." : undefined}
        confirmDisabled={updateFaceMutation.isPending}
        cancelDisabled={updateFaceMutation.isPending}
      />
    </div>
  );
}
