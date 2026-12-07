import { useToggle } from "@/lib/hooks/useToggle";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import Webcam from "react-webcam";
import { Camera, RotateCcw, SwitchCamera } from "lucide-react";
import { Button } from "@/components/ui/button";

type FacingMode = "environment" | "user";

export function WebcamInput({
  imageDetails,
  setImageDetails,
  size = 250,
  label = "Photo",
  required = true,
}: {
  imageDetails: string | null;
  setImageDetails: (picture: string | null) => void;
  size?: number;
  /** `null` hides the label (when a panel title already names the photo). */
  label?: string | null;
  required?: boolean;
}) {
  const [cameraIsOpen, toggleCameraOpen, setCameraIsOpen] = useToggle(true);
  // The back camera by default (staff photograph the patient); switch to the
  // front one on a phone that only shows the user, or for a self-portrait.
  const [facingMode, setFacingMode] = useState<FacingMode>("environment");

  const webcamRef = useRef<Webcam>(null);
  const webcamCapture = useCallback(() => {
    const imgSrc = webcamRef.current?.getScreenshot() || null;
    setImageDetails(imgSrc);
  }, [setImageDetails]);

  // Show the camera only while there is no photo (just taken or passed in).
  useEffect(() => {
    setCameraIsOpen(!imageDetails);
  }, [imageDetails, setCameraIsOpen]);

  return (
    <div className="flex flex-col items-center gap-2">
      {label !== null && (
        <label className="block text-sm font-semibold">
          {label}
          {required && <span className="text-destructive">*</span>}
        </label>
      )}
      {!cameraIsOpen && (
        <div
          className="relative flex aspect-square w-full items-center justify-center border border-border bg-muted"
          style={{ maxWidth: size }}
        >
          {imageDetails != null && (
            <Image src={imageDetails} alt="" fill={true} unoptimized={true} />
          )}
        </div>
      )}

      {cameraIsOpen && (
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
            id="webcam"
          />
          <div className="flex w-full gap-2">
            <Button type="button" className="flex-1" onClick={webcamCapture}>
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
        </div>
      )}
      <div
        className="flex w-full items-center justify-center *:w-full"
        style={{ maxWidth: size }}
      >
        {!cameraIsOpen ? (
          imageDetails == null ? (
            <Button type="button" onClick={toggleCameraOpen}>
              <Camera aria-hidden />
              Take Photo
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                toggleCameraOpen();
                setImageDetails(null);
              }}
            >
              <RotateCcw aria-hidden />
              Retake Photo
            </Button>
          )
        ) : (
          // Cancel needs a photo to go back to.
          imageDetails != null && (
            <Button type="button" variant="outline" onClick={toggleCameraOpen}>
              Cancel
            </Button>
          )
        )}
      </div>
    </div>
  );
}
