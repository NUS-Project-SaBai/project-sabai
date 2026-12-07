import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { WebcamInput } from "@/components/interactive/inputs/WebcamInput";
import { AppPanel } from "@/components/app/AppPanel";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import FindPatient from "@/components/scanFace/FindPatient";
import LinkExistingPatient from "@/components/scanFace/LinkExistingPatient";
import MatchingPatients, {
  RegisterPatientButton,
} from "@/components/scanFace/MatchingPatients";
import RegistrationPage from "@/components/scanFace/RegistrationPage";
import { ResultMessage } from "@/components/scanFace/PatientResultList";
import { useVillageCode } from "@/lib/context/VillageCodeContext";
import { Mode } from "@/types/scan";
import { paths } from "@/utils/paths";

/**
 * Front desk: photograph the patient, then start a visit for a face match,
 * link the photo to a patient the search missed, or register them. "Find
 * patient" starts a visit without the camera.
 */
function ScanFacePage() {
  const [imgDetails, setImgDetails] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>(Mode.MATCHING);
  const { selectedVillageCodeId, isLoading: villagesLoading } =
    useVillageCode();

  // Linking needs a photo; retaking goes back to matching.
  const handleImage: React.Dispatch<React.SetStateAction<string | null>> = (
    next,
  ) => {
    const value = typeof next === "function" ? next(imgDetails) : next;
    setImgDetails(value);
    if (value === null && mode === Mode.MANUAL) setMode(Mode.MATCHING);
  };

  function renderWork() {
    if (mode === Mode.REGISTERING) {
      return (
        <RegistrationPage
          imgDetails={imgDetails}
          setImgDetails={handleImage}
          setMode={setMode}
        />
      );
    }

    if (mode === Mode.MANUAL && imgDetails) {
      return (
        <LinkExistingPatient
          imgDetails={imgDetails}
          setImgDetails={handleImage}
          setMode={setMode}
        />
      );
    }

    return (
      <>
        {imgDetails ? (
          <MatchingPatients
            key={imgDetails}
            imgDetails={imgDetails}
            setMode={setMode}
          />
        ) : (
          <AppPanel
            title="Face matches"
            actions={<RegisterPatientButton setMode={setMode} />}
            flush
          >
            <ResultMessage>Capture a photo to find matches.</ResultMessage>
          </AppPanel>
        )}
        <FindPatient />
      </>
    );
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
              imageDetails={imgDetails}
              setImageDetails={handleImage}
              size={400}
              label={null}
            />
          </div>
        </AppPanel>
        <div className="flex min-w-0 flex-col gap-3">{renderWork()}</div>
      </div>
    </div>
  );
}

export default ScanFacePage;
