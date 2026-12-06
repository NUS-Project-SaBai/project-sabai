import { TriangleAlert } from "lucide-react";
import { WebcamInput } from "@/components/interactive/inputs/WebcamInput";
import { AppPanel } from "@/components/app/AppPanel";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import DuplicateVisitModal from "@/components/scanFace/DuplicateVisitModal";
import FindPatient from "@/components/scanFace/FindPatient";
import LinkExistingPatient from "@/components/scanFace/LinkExistingPatient";
import MatchingPatients, {
  RegisterPatientButton,
} from "@/components/scanFace/MatchingPatients";
import RegistrationPage from "@/components/scanFace/RegistrationPage";
import { ResultMessage } from "@/components/scanFace/PatientResultList";
import { useStartVisit } from "@/components/scanFace/useStartVisit";
import { useVillageCode } from "@/lib/context/VillageCodeContext";
import { useMachine } from "@/lib/machines/machine";
import {
  isScanFaceBusy,
  scanFaceFlowMachine,
} from "@/lib/machines/scanFaceFlow";
import { trpc } from "@/utils/trpc";
import { paths } from "@/utils/paths";

/**
 * Front desk: photograph the patient, then start a visit for a face match,
 * link the photo to a patient the search missed, or register them. "Find
 * patient" starts a visit without the camera.
 *
 * Modes and what blocks them: `src/lib/machines/scanFaceFlow.ts`. Starting a
 * visit (matches and Find patient share one starter) lives here, above the
 * modes, so its outcome survives a retake or a mode switch.
 */
function ScanFacePage() {
  const [flow, send] = useMachine(scanFaceFlowMachine);
  const visit = useStartVisit();
  const faceSearch = trpc.patientsRouter.searchPatientsByPicture.useMutation();
  const { selectedVillageCodeId, isLoading: villagesLoading } =
    useVillageCode();
  const busy = isScanFaceBusy(flow);

  // The search runs on the event that produced the photo, so the matches
  // panel never renders a new photo with an idle search.
  function searchFaces(photo: string) {
    if (faceSearch.variables?.picture === photo && !faceSearch.isError) return;
    faceSearch.mutate({ picture: photo });
  }

  function handlePhoto(photo: string | null) {
    if (photo === null) {
      send({ type: "retake" });
      return;
    }
    send({ type: "captured", photo });
    if (flow.kind === "matching") searchFaces(photo);
  }

  function matchInstead() {
    send({ type: "matchInstead" });
    if (!busy && flow.photo !== null) searchFaces(flow.photo);
  }

  function renderWork() {
    switch (flow.kind) {
      case "registering":
        return (
          <RegistrationPage
            state={flow}
            send={(event) =>
              event.type === "matchInstead" ? matchInstead() : send(event)
            }
          />
        );
      case "linking":
        return (
          <LinkExistingPatient
            photo={flow.photo}
            busy={flow.busy}
            send={send}
          />
        );
      case "matching":
        return (
          <>
            {flow.photo ? (
              <MatchingPatients
                faceSearch={faceSearch}
                visit={visit}
                onLink={() => send({ type: "link" })}
                onRegister={() => send({ type: "register" })}
              />
            ) : (
              <AppPanel
                title="Face matches"
                actions={
                  <RegisterPatientButton
                    onClick={() => send({ type: "register" })}
                  />
                }
                flush
              >
                <ResultMessage>Capture a photo to find matches.</ResultMessage>
              </AppPanel>
            )}
            <FindPatient visit={visit} />
          </>
        );
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <PageTitle title="Scan Face" />
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: paths.home() },
          { label: "Scan Face" },
        ]}
        title="Scan Face"
        className="mb-0"
      />
      {!villagesLoading && !selectedVillageCodeId ? (
        <p className="flex items-start gap-2 border border-warning-border bg-warning-subtle px-3 py-2 text-xs font-semibold text-warning touch:text-sm">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          No village selected. Choose the village in the top bar before starting
          a visit or registering a patient.
        </p>
      ) : null}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:items-start">
        <AppPanel title="Capture" className="lg:sticky lg:top-16">
          {/* Square preview; on phones it leaves room for the results below. */}
          <div className="mx-auto w-full max-w-[min(100%,24rem,55dvh)]">
            <WebcamInput
              imageDetails={flow.photo}
              setImageDetails={handlePhoto}
              size={400}
              label={null}
              locked={busy}
            />
          </div>
        </AppPanel>
        <div className="flex min-w-0 flex-col gap-3">{renderWork()}</div>
      </div>
      <DuplicateVisitModal
        confirmation={visit.confirmation}
        patientName={visit.confirmationName}
        prompt="Start another visit anyway?"
        onCancel={visit.cancel}
        onConfirm={visit.confirm}
        confirmLabel={visit.isCreating ? "Starting…" : undefined}
        confirmDisabled={visit.isCreating}
        cancelDisabled={!visit.canCancel}
      />
    </div>
  );
}

export default ScanFacePage;
