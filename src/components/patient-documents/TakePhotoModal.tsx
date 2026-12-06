import { useState } from "react";
import toast from "react-hot-toast";
import Modal from "@/components/interactive/Modal";
import ModalToast from "@/components/interactive/ModalToast";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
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

export default function TakePhotoModal({
  patientId,
  onClose,
}: {
  patientId: number;
  onClose: () => void;
}) {
  const [photo, setPhoto] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const upload = useUploadPatientFiles(patientId);
  const isUploading = upload.isPending;

  const handleUpload = () => {
    if (!photo) return;
    const file = dataUrlToFile(photo, photoFileName());
    const error = getFileError(file.size, file.type);
    if (error) {
      toast.error(error, { toasterId: "modal" });
      return;
    }

    upload.mutate([{ file, description }], {
      onError: (error) => toast.error(error.message, { toasterId: "modal" }),
      onSuccess: () => {
        toast.success("Uploaded photo");
        onClose();
      },
    });
  };

  return (
    <Modal
      title="Take Photo"
      onClose={onClose}
      // Closing mid-upload would hide its outcome (and the failed files).
      canClose={!isUploading}
      maxWidthClassName="max-w-lg"
    >
      <ModalToast />
      <div className="flex flex-col gap-3">
        <WebcamInput
          imageDetails={photo}
          setImageDetails={setPhoto}
          size={480}
          required={false}
          locked={isUploading}
        />

        {photo && (
          <Input
            type="text"
            aria-label="Photo description"
            placeholder="Add description…"
            value={description}
            disabled={isUploading}
            onChange={(e) => setDescription(e.target.value)}
            className="bg-card"
          />
        )}

        <Button
          type="button"
          disabled={isUploading || !photo}
          onClick={handleUpload}
          className="w-full font-semibold"
        >
          {isUploading ? (
            <Spinner aria-hidden="true" />
          ) : (
            <Upload aria-hidden="true" />
          )}
          {isUploading ? "Uploading…" : "Upload"}
        </Button>
      </div>
    </Modal>
  );
}
