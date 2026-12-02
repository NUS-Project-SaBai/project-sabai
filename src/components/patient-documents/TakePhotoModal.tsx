import { useState } from "react";
import toast from "react-hot-toast";
import Modal from "@/components/interactive/Modal";
import ModalToast from "@/components/interactive/ModalToast";
import { Button } from "@/components/interactive/Button/Button";
import { WebcamInput } from "@/components/interactive/inputs/WebcamInput";
import { dataUrlToFile, getFileError } from "@/lib/utils/files";
import { useUploadPatientFiles } from "./useUploadPatientFiles";

// e.g. "photo-20261202-143005.jpg", so photos sort by when they were taken.
function photoFileName(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
  const time = `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  return `photo-${day}-${time}.jpg`;
}

/** Takes a photo with the device camera and uploads it as a patient document. */
export default function TakePhotoModal({
  patientId,
  onClose,
}: {
  patientId: number;
  onClose: () => void;
}) {
  const [photo, setPhoto] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const uploadFiles = useUploadPatientFiles(patientId);

  const handleUpload = async () => {
    if (!photo) return;
    const file = dataUrlToFile(photo, photoFileName());
    const error = getFileError(file.size, file.type);
    if (error) {
      toast.error(error, { toasterId: "modal" });
      return;
    }

    setIsUploading(true);
    const [failure] = await uploadFiles([{ file, description }]);
    setIsUploading(false);

    if (failure) {
      toast.error(`Failed to upload:\n${failure.message}`, {
        toasterId: "modal",
      });
      return;
    }
    toast.success("Uploaded photo");
    onClose();
  };

  return (
    <Modal
      title="Take Photo"
      // Closing mid-upload would hide any failure message.
      onClose={() => !isUploading && onClose()}
      maxWidthClassName="max-w-lg"
    >
      <ModalToast />
      <div className="flex flex-col gap-4">
        <WebcamInput
          imageDetails={photo}
          setImageDetails={setPhoto}
          size={480}
          required={false}
        />

        {photo && (
          <input
            type="text"
            aria-label="Photo description"
            placeholder="Add description..."
            value={description}
            disabled={isUploading}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded border border-slate-300 px-2 py-1 text-sm"
          />
        )}

        <Button
          colour="emerald"
          title={isUploading ? "Uploading..." : "Upload"}
          loading={isUploading}
          disabled={!photo}
          onClick={handleUpload}
          className="w-full"
        />
      </div>
    </Modal>
  );
}
