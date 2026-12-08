import { trpc } from "@/utils/trpc";
import { useEffect, useState } from "react";
import TableHeader from "@/components/TableHeader";
import TableRow from "@/components/TableRow";
import TableCell from "@/components/TableCell";
import { PatientPhoto } from "@/components/PatientPhoto";
import LoadingSpinner from "@/components/LoadingSpinner";
import { Mode } from "@/types/scan";
import { Button } from "@/components/interactive/Button/Button";
import { MdPersonSearch } from "react-icons/md";
import { formatPatientId, formatPatientNameWithId } from "@/lib/utils/patient";
import toast from "react-hot-toast";
import { useRecentVisitGuard } from "./useRecentVisitGuard";
import DuplicateVisitModal from "./DuplicateVisitModal";
import { useRequiredVillageCode } from "./useRequiredVillageCode";
import { RegistrationRemarksField } from "./RegistrationRemarksField";

export default function MatchingPatients({
  imgDetails,
  setMode,
}: {
  imgDetails: string;
  setMode: React.Dispatch<React.SetStateAction<Mode>>;
}) {
  const [registrationRemarks, setRegistrationRemarks] = useState("");
  const { selectedVillageCodeId, ensureVillageCode } = useRequiredVillageCode();
  const {
    duplicateVisitConfirmation,
    isCheckingDuplicate,
    requestConfirmation,
    confirm,
    dismiss,
  } = useRecentVisitGuard();
  const utils = trpc.useUtils();
  const searchPatientsByPictureQuery =
    trpc.patientsRouter.searchPatientsByPicture.useMutation();
  const createVisitMutation = trpc.visitsRouter.create.useMutation({
    onSuccess() {
      void utils.patientsRouter.invalidate();
      void utils.visitsRouter.invalidate();
    },
  });

  function handleCreateVisit(patientId: number) {
    if (!ensureVillageCode()) {
      return;
    }

    void requestConfirmation(patientId, () => submitCreateVisit(patientId));
  }

  function submitCreateVisit(patientId: number) {
    if (!ensureVillageCode() || selectedVillageCodeId === null) {
      return;
    }

    createVisitMutation.mutate(
      {
        patientId,
        villageCodeId: selectedVillageCodeId,
        registrationRemarks: registrationRemarks.trim() || undefined,
      },
      {
        onSuccess() {
          toast.success("Visit created successfully!");
          setRegistrationRemarks("");
          dismiss();
        },
        onError(error) {
          console.error("Error creating visit:", error);
          toast.error("Failed to create visit. Please try again.");
        },
      },
    );
  }

  useEffect(() => {
    searchPatientsByPictureQuery.mutate({ picture: imgDetails });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imgDetails]); // suppress warning about missing dependencies because we only want to run this effect when imgDetails changes

  if (searchPatientsByPictureQuery.isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <h2 className="text-lg font-semibold text-gray-700">
          The server encountered an error while trying to find matches.
        </h2>
        <p className="text-sm text-gray-400">
          Retry the search, link this photo to an existing patient, or register
          a new one.
        </p>
        <div className="flex flex-wrap justify-center gap-3 mt-4">
          <Button
            colour="emerald"
            variant="outline"
            title="Try again"
            onClick={() =>
              searchPatientsByPictureQuery.mutate({ picture: imgDetails })
            }
          />
          <LinkExistingPatientButton setMode={setMode} />
          <Button
            onClick={() => setMode(Mode.REGISTERING)}
            colour="indigo"
            title="Register New Patient"
          />
        </div>
      </div>
    );
  }

  if (searchPatientsByPictureQuery.isIdle) {
    return (
      <div className="flex-col">
        <h2 className="text-xl font-bold mb-4 text-center py-10">
          Enter a face image to find matching patients.
        </h2>
      </div>
    );
  }

  if (searchPatientsByPictureQuery.isPending) {
    return (
      <LoadingSpinner message="Finding face matches..." className="p-12" />
    );
  }

  if (searchPatientsByPictureQuery.data.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <MdPersonSearch className="text-gray-300" size={64} />
        <h2 className="text-lg font-semibold text-gray-700">
          No matches found
        </h2>
        <p className="text-sm text-gray-400">
          We couldn&apos;t find a patient matching this face.
        </p>
        <div className="flex gap-3 mt-4">
          <LinkExistingPatientButton setMode={setMode} />
          <Button
            onClick={() => setMode(Mode.REGISTERING)}
            colour="indigo"
            title="Register New Patient"
          />
        </div>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-xl font-bold mb-4">Found matches:</h2>
      <div className="mb-4 max-w-xl">
        <RegistrationRemarksField
          value={registrationRemarks}
          onChange={setRegistrationRemarks}
          disabled={isCheckingDuplicate || createVisitMutation.isPending}
        />
      </div>
      <table className="min-w-full divide-y divide-slate-200">
        <TableHeader headers={["ID", "Photo", "Full Name", "Actions"]} />
        <tbody className="bg-white divide-y divide-slate-200">
          {searchPatientsByPictureQuery.data.map((patient) => (
            <TableRow key={patient.id}>
              <TableCell>
                <div className="text-sm font-medium text-slate-900">
                  {formatPatientId(patient.id)}
                </div>
              </TableCell>
              <TableCell>
                <PatientPhoto pictureUrl={patient.patientImageUrl} />
              </TableCell>
              <TableCell>
                <div className="text-sm font-medium text-slate-900">
                  {formatPatientNameWithId(patient.id, patient.name)}
                </div>
              </TableCell>
              <TableCell>
                <Button
                  colour="emerald"
                  title={
                    isCheckingDuplicate || createVisitMutation.isPending
                      ? "Creating..."
                      : "Create Visit"
                  }
                  disabled={
                    isCheckingDuplicate || createVisitMutation.isPending
                  }
                  onClick={() => handleCreateVisit(patient.id)}
                />
              </TableCell>
            </TableRow>
          ))}
        </tbody>
      </table>
      <div className="flex gap-3 mt-6 justify-center">
        <LinkExistingPatientButton setMode={setMode} />
        <Button
          colour="indigo"
          onClick={() => setMode(Mode.REGISTERING)}
          title="Register New Patient Instead"
        />
      </div>
      <DuplicateVisitModal
        confirmation={duplicateVisitConfirmation}
        prompt="Are you sure you want to create another?"
        onCancel={dismiss}
        onConfirm={confirm}
        confirmLabel={createVisitMutation.isPending ? "Creating..." : undefined}
        confirmDisabled={createVisitMutation.isPending}
      />
    </div>
  );
}

function LinkExistingPatientButton({
  setMode,
}: {
  setMode: React.Dispatch<React.SetStateAction<Mode>>;
}) {
  return (
    <Button
      colour="white"
      variant="outline"
      title="Link Existing Patient"
      onClick={() => setMode(Mode.MANUAL)}
    />
  );
}
