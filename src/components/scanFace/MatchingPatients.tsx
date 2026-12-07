import { useMemo } from "react";
import { ScanFace, UserPlus, Link2 } from "lucide-react";
import { trpc, type RouterOutput } from "@/utils/trpc";
import { AppPanel } from "@/components/app/AppPanel";
import LoadingSpinner from "@/components/LoadingSpinner";
import { Button } from "@/components/ui/button";
import {
  PatientResultRow,
  ResultMessage,
  StartVisitButton,
} from "./PatientResultList";
import type { StartVisit } from "./useStartVisit";

type FaceMatch =
  RouterOutput["patientsRouter"]["searchPatientsByPicture"][number];

/** The face search request for the current photo, as the page holds it. */
export interface FaceSearch {
  data?: FaceMatch[];
  isIdle?: boolean;
  isPending: boolean;
  isError: boolean;
}

/** "Register New Patient", the way out when the face is not on file. */
export function RegisterPatientButton({
  onClick,
  variant = "outline",
}: {
  onClick: () => void;
  variant?: "outline" | "default";
}) {
  return (
    <Button variant={variant} onClick={onClick}>
      <UserPlus aria-hidden />
      Register New Patient
    </Button>
  );
}

/**
 * Patients whose faceprint matches the photo, one row each with a single
 * "Start Visit" action. The search runs when the photo is captured (on the
 * page), so this panel never shows a stale or idle search for a new photo.
 */
export default function MatchingPatients({
  faceSearch,
  visit,
  onLink,
  onRegister,
}: {
  faceSearch: FaceSearch;
  visit: StartVisit;
  onLink: () => void;
  onRegister: () => void;
}) {
  // The roster adds the village and last visit the face search lacks; it is
  // usually cached already by the app bar search.
  const { data: roster } = trpc.patientsRouter.listWithLatestVisit.useQuery();
  // Captured and sent in the same click; until the request reports pending
  // it is idle, which still means "searching".
  const isSearching = faceSearch.isPending || faceSearch.isIdle === true;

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
      <Button variant="outline" onClick={onLink}>
        <Link2 aria-hidden />
        Link Existing Patient
      </Button>
      <RegisterPatientButton
        onClick={onRegister}
        variant={
          !isSearching && !faceSearch.isError && matches.length === 0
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

    if (isSearching) {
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
                started={visit.isStarted(patient.id)}
              />
            }
          />
        ))}
      </ul>
    );
  }

  return (
    <AppPanel
      title="Face matches"
      description={
        !isSearching && matches.length > 0
          ? `${matches.length} found`
          : undefined
      }
      actions={actions}
      flush
    >
      {renderBody()}
    </AppPanel>
  );
}
