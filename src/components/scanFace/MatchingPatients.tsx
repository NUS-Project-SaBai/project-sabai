import { useEffect, useMemo } from "react";
import { ScanFace, UserPlus, Link2 } from "lucide-react";
import { trpc } from "@/utils/trpc";
import { AppPanel } from "@/components/app/AppPanel";
import LoadingSpinner from "@/components/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { Mode } from "@/types/scan";
import DuplicateVisitModal from "./DuplicateVisitModal";
import {
  PatientResultRow,
  ResultMessage,
  StartVisitButton,
} from "./PatientResultList";
import { useStartVisit } from "./useStartVisit";

type SetMode = React.Dispatch<React.SetStateAction<Mode>>;

/** "Register New Patient", the way out when the face is not on file. */
export function RegisterPatientButton({
  setMode,
  variant = "outline",
}: {
  setMode: SetMode;
  variant?: "outline" | "default";
}) {
  return (
    <Button variant={variant} onClick={() => setMode(Mode.REGISTERING)}>
      <UserPlus aria-hidden />
      Register New Patient
    </Button>
  );
}

function LinkExistingPatientButton({ setMode }: { setMode: SetMode }) {
  return (
    <Button variant="outline" onClick={() => setMode(Mode.MANUAL)}>
      <Link2 aria-hidden />
      Link Existing Patient
    </Button>
  );
}

/**
 * Patients whose faceprint matches the photo, one row each with a single
 * "Start Visit" action.
 */
export default function MatchingPatients({
  imgDetails,
  setMode,
}: {
  imgDetails: string;
  setMode: SetMode;
}) {
  const visit = useStartVisit();
  const faceSearch = trpc.patientsRouter.searchPatientsByPicture.useMutation();
  // The roster adds the village and last visit the face search lacks; it is
  // usually cached already by the app bar search.
  const { data: roster } = trpc.patientsRouter.listWithLatestVisit.useQuery();

  // Search only when the image changes.
  useEffect(() => {
    faceSearch.mutate({ picture: imgDetails });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imgDetails]);

  const matches = useMemo(() => {
    const byId = new Map(
      (roster ?? []).map((patient) => [patient.id, patient]),
    );
    return (faceSearch.data ?? []).map((patient) => {
      const listed = byId.get(patient.id);
      return {
        ...patient,
        villageCode: listed?.villageCode ?? null,
        villageColorHex: listed?.villageColorHex ?? null,
        lastVisitDate: listed?.lastVisitDate ?? null,
      };
    });
  }, [faceSearch.data, roster]);

  const actions = (
    <>
      <LinkExistingPatientButton setMode={setMode} />
      <RegisterPatientButton
        setMode={setMode}
        variant={
          !faceSearch.isPending && !faceSearch.isError && matches.length === 0
            ? "default"
            : "outline"
        }
      />
    </>
  );

  function renderBody() {
    if (faceSearch.isError) {
      return (
        <ResultMessage tone="error">
          The server encountered an error while searching for matches. Retake
          the photo, find the patient by name, or register them.
        </ResultMessage>
      );
    }

    if (faceSearch.isIdle) {
      return <ResultMessage>Capture a photo to find matches.</ResultMessage>;
    }

    if (faceSearch.isPending) {
      return (
        <LoadingSpinner message="Finding face matches..." className="p-8" />
      );
    }

    if (matches.length === 0) {
      return (
        <div className="flex flex-col items-center gap-1 px-3 py-6 text-center">
          <ScanFace
            aria-hidden
            className="mb-1 size-10 text-muted-foreground"
          />
          <p className="text-sm font-semibold">No matches found</p>
          <p className="text-xs text-muted-foreground touch:text-sm">
            Link this photo to an existing patient, or register a new one.
          </p>
        </div>
      );
    }

    return (
      <ul aria-label="Matching patients" className="divide-y divide-border">
        {matches.map((patient) => (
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

  const confirmationName = matches.find(
    (patient) => patient.id === visit.confirmation?.patientId,
  )?.name;

  return (
    <AppPanel
      title="Face matches"
      description={
        !faceSearch.isPending && matches.length > 0
          ? `${matches.length} found`
          : undefined
      }
      actions={actions}
      flush
    >
      {renderBody()}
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
