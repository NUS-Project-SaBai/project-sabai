import { useToggle } from "@/lib/hooks/useToggle";
import Image from "next/image";
import { useCallback, useEffect, useRef } from "react";
import Webcam from "react-webcam";
import { Button } from "@/components/interactive/Button/Button";

const videoConstraints = {
  width: 720,
  height: 720,
  facingMode: "environment",
};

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
  label?: string;
  required?: boolean;
}) {
  const [cameraIsOpen, toggleCameraOpen, setCameraIsOpen] = useToggle(true);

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
    <div className="flex flex-col items-center">
      <label className="block text-sm font-medium">
        {label}
        {required && <span className="text-red-500">*</span>}
      </label>
      {!cameraIsOpen && (
        <div
          className="relative flex items-center justify-center bg-gray-400 w-full aspect-square"
          style={{ maxWidth: size }}
        >
          {imageDetails != null && (
            <Image src={imageDetails} alt="" fill={true} unoptimized={true} />
          )}
        </div>
      )}

      {cameraIsOpen && (
        <div
          className="flex flex-col items-center justify-center space-y-2 w-full"
          style={{ maxWidth: size }}
        >
          <Webcam
            audio={false}
            width="100%"
            ref={webcamRef}
            screenshotFormat="image/jpeg"
            screenshotQuality={1}
            videoConstraints={videoConstraints}
            id="webcam"
          />
          <Button title="Capture" colour="emerald" onClick={webcamCapture} />
        </div>
      )}
      <div className="mt-6 flex items-center justify-center">
        {!cameraIsOpen ? (
          imageDetails == null ? (
            <Button
              colour="emerald"
              title="Take Photo"
              onClick={toggleCameraOpen}
            />
          ) : (
            <Button
              colour="white"
              title="Retake Photo"
              onClick={() => {
                toggleCameraOpen();
                setImageDetails(null);
              }}
            />
          )
        ) : (
          // Cancel needs a photo to go back to.
          imageDetails != null && (
            <Button colour="white" title="Cancel" onClick={toggleCameraOpen} />
          )
        )}
      </div>
    </div>
  );
}
