import Image from "next/image";
import { useRef, useState } from "react";
import Webcam from "react-webcam";
import { Camera, CameraOff, RotateCcw, SwitchCamera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMachine } from "@/lib/machines/machine";
import {
  initialWebcamState,
  restorablePhoto,
  webcamMachine,
} from "@/lib/machines/webcam";

type FacingMode = "environment" | "user";

/**
 * A photo field backed by the device camera. States: `src/lib/machines/webcam.ts`.
 */
export function WebcamInput({
  imageDetails,
  setImageDetails,
  size = 250,
  label = "Photo",
  required = true,
  autoStart = true,
  locked = false,
}: {
  imageDetails: string | null;
  setImageDetails: (picture: string | null) => void;
  size?: number;
  /** `null` hides the label (when a panel title already names the photo). */
  label?: string | null;
  required?: boolean;
  /**
   * Start the camera when there is no photo. Turn off for an optional photo,
   * so the camera (and its permission prompt) waits for "Take Photo".
   */
  autoStart?: boolean;
  /** Blocks capturing and retaking, e.g. while the photo is being saved. */
  locked?: boolean;
}) {
  const [state, send] = useMachine(webcamMachine, () =>
    initialWebcamState(imageDetails, autoStart),
  );
  // Follow the parent's photo (a capture, an undo, or a reset after saving)
  // while rendering, not in an effect, so a stale view never paints.
  const [seenPhoto, setSeenPhoto] = useState(imageDetails);
  if (seenPhoto !== imageDetails) {
    setSeenPhoto(imageDetails);
    send({ type: "photoChanged", photo: imageDetails, autoStart });
  }

  // The back camera by default (staff photograph the patient); switch to the
  // front one on a phone that only shows the user, or for a self-portrait.
  const [facingMode, setFacingMode] = useState<FacingMode>("environment");
  const webcamRef = useRef<Webcam>(null);

  const capture = () => {
    const picture = webcamRef.current?.getScreenshot() || null;
    if (picture === null) {
      // No frame yet (the camera is still starting): say so instead of
      // silently doing nothing.
      send({ type: "captureFailed" });
      return;
    }
    setImageDetails(picture);
  };

  const retake = () => {
    if (imageDetails === null) return;
    send({ type: "retake", photo: imageDetails });
    setImageDetails(null);
  };

  const previous = restorablePhoto(state);
  const cancel = () => {
    if (previous === null) return;
    send({ type: "cancel" });
    setImageDetails(previous);
  };

  const cancelButton =
    previous !== null ? (
      <Button
        type="button"
        variant="outline"
        disabled={locked}
        onClick={cancel}
      >
        Cancel
      </Button>
    ) : null;

  function renderBody() {
    switch (state.kind) {
      case "preview":
        return (
          <>
            <div
              className="relative flex aspect-square w-full items-center justify-center border border-border bg-muted"
              style={{ maxWidth: size }}
            >
              {imageDetails != null && (
                <Image src={imageDetails} alt="" fill unoptimized />
              )}
            </div>
            <div className="flex w-full *:w-full" style={{ maxWidth: size }}>
              <Button
                type="button"
                variant="outline"
                disabled={locked}
                onClick={retake}
              >
                <RotateCcw aria-hidden />
                Retake Photo
              </Button>
            </div>
          </>
        );
      case "off":
        return (
          <>
            <div
              className="flex aspect-square w-full items-center justify-center border border-border bg-muted text-muted-foreground"
              style={{ maxWidth: size }}
            >
              <Camera aria-hidden className="size-8" />
            </div>
            <div className="flex w-full *:w-full" style={{ maxWidth: size }}>
              <Button
                type="button"
                disabled={locked}
                onClick={() => send({ type: "takePhoto" })}
              >
                <Camera aria-hidden />
                Take Photo
              </Button>
            </div>
          </>
        );
      case "error":
        return (
          <div
            className="flex w-full flex-col items-center gap-2"
            style={{ maxWidth: size }}
          >
            <div
              role="alert"
              className="flex aspect-square w-full flex-col items-center justify-center gap-2 border border-destructive/40 bg-muted p-4 text-center text-sm text-destructive"
            >
              <CameraOff aria-hidden className="size-8" />
              Camera unavailable. Allow camera access in the browser settings,
              then try again.
            </div>
            <div className="flex w-full gap-2 *:flex-1">
              <Button
                type="button"
                disabled={locked}
                onClick={() => send({ type: "retry" })}
              >
                Try again
              </Button>
              {cancelButton}
            </div>
          </div>
        );
      case "live":
        return (
          <div
            className="flex w-full flex-col items-center justify-center gap-2"
            style={{ maxWidth: size }}
          >
            <Webcam
              audio={false}
              width="100%"
              ref={webcamRef}
              screenshotFormat="image/jpeg"
              screenshotQuality={1}
              videoConstraints={{ width: 720, height: 720, facingMode }}
              onUserMediaError={() => send({ type: "cameraError" })}
              id="webcam"
            />
            {state.captureFailed ? (
              <p role="status" className="text-xs text-warning touch:text-sm">
                The camera isn&apos;t ready yet. Try again in a moment.
              </p>
            ) : null}
            <div className="flex w-full gap-2">
              <Button
                type="button"
                className="flex-1"
                disabled={locked}
                onClick={capture}
              >
                <Camera aria-hidden />
                Capture
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="touch:size-11"
                aria-label="Switch camera"
                title={
                  facingMode === "environment"
                    ? "Switch to the front camera"
                    : "Switch to the back camera"
                }
                onClick={() =>
                  setFacingMode((current) =>
                    current === "environment" ? "user" : "environment",
                  )
                }
              >
                <SwitchCamera aria-hidden />
              </Button>
            </div>
            {cancelButton ? (
              <div className="flex w-full *:w-full">{cancelButton}</div>
            ) : null}
          </div>
        );
    }
  }

  return (
    <div className="flex flex-col items-center gap-2">
      {label !== null && (
        <label className="block text-sm font-semibold">
          {label}
          {required && <span className="text-destructive">*</span>}
        </label>
      )}
      {renderBody()}
    </div>
  );
}
