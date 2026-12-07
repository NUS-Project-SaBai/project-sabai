import { useState } from "react";
import Image from "next/image";
import toast from "react-hot-toast";
import Modal from "@/components/interactive/Modal";
import ModalToast from "@/components/interactive/ModalToast";
import { Button } from "@/components/interactive/Button/Button";
import { ALLOWED_IMAGE_TYPES } from "@/lib/constants/files";
import { fileToDataUrl, getImageFileError } from "@/lib/utils/files";
import FileDropzone from "./FileDropzone";
import { useUploadPatientFiles } from "./useUploadPatientFiles";
import type { UploadedPhoto } from "./TakePhotoModal";

type SelectedPhoto = { file: File; dataUrl: string };

/**
 * Picks one JPEG/PNG and uploads it as a patient document. `onUploaded` gets the new file's
 * id and a local preview, for callers that link the photo to a record (e.g. mouth photo).
 */
export default function UploadPhotoModal({
  patientId,
  onClose,
  onUploaded,
  title = "Upload Photo",
  defaultDescription = "",
}: {
  patientId: number;
  onClose: () => void;
  onUploaded?: (photo: UploadedPhoto) => void;
  title?: string;
  defaultDescription?: string;
}) {
  const [selected, setSelected] = useState<SelectedPhoto | null>(null);
  const [description, setDescription] = useState(defaultDescription);
  const upload = useUploadPatientFiles(patientId);
  const isUploading = upload.isPending;

  const pickFile = async (files: FileList) => {
    const file = files[0];
    if (!file) return;
    const error = getImageFileError(file.size, file.type);
    if (error) {
      toast.error(`${file.name} - ${error}`, { toasterId: "modal" });
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      setSelected({ file, dataUrl });
    } catch {
      toast.error(`${file.name} - Could not read file`, { toasterId: "modal" });
    }
  };

  const handleUpload = () => {
    if (!selected) return;
    upload.mutate([{ file: selected.file, description }], {
      onError: (error) => toast.error(error.message, { toasterId: "modal" }),
      onSuccess: ([uploaded]) => {
        toast.success("Uploaded photo");
        onUploaded?.({ fileId: uploaded.fileId, dataUrl: selected.dataUrl });
        onClose();
      },
    });
  };

  return (
    <Modal
      title={title}
      // Closing mid-upload would hide any failure message.
      onClose={() => !isUploading && onClose()}
      maxWidthClassName="max-w-lg"
    >
      <ModalToast />
      <div className="flex flex-col gap-4">
        {selected ? (
          <div className="relative mx-auto aspect-square w-full max-w-xs overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
            <Image
              src={selected.dataUrl}
              alt="Selected mouth photo"
              fill
              unoptimized
              className="object-cover"
            />
          </div>
        ) : (
          <FileDropzone
            onFiles={pickFile}
            disabled={isUploading}
            accept={ALLOWED_IMAGE_TYPES.join(",")}
            multiple={false}
            prompt="Drag and drop an image here, or click to select"
            hint="JPEG or PNG, up to 25 MB"
          />
        )}

        {selected && (
          <>
            <input
              type="text"
              aria-label="Photo description"
              placeholder="Add description…"
              value={description}
              disabled={isUploading}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded border border-slate-300 px-2 py-1 text-sm"
            />
            <Button
              colour="indigo"
              variant="outline"
              title="Choose another image"
              disabled={isUploading}
              onClick={() => setSelected(null)}
              className="w-full"
            />
          </>
        )}

        <Button
          colour="emerald"
          title={isUploading ? "Uploading…" : "Upload"}
          loading={isUploading}
          disabled={!selected}
          onClick={handleUpload}
          className="w-full"
        />
      </div>
    </Modal>
  );
}
