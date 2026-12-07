import { useState } from "react";
import toast from "react-hot-toast";
import Modal from "@/components/interactive/Modal";
import ModalToast from "@/components/interactive/ModalToast";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { getFileError } from "@/lib/utils/files";
import FileDropzone from "./FileDropzone";
import SelectedFileRow from "./SelectedFileRow";
import { useUploadPatientFiles } from "./useUploadPatientFiles";

type SelectedFile = { file: File; description: string };

const isSameFile = (a: File, b: File) =>
  a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

export default function UploadDocumentsModal({
  patientId,
  visitId,
  title = "Upload Document",
  onClose,
}: {
  patientId: number;
  visitId?: number;
  title?: string;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<SelectedFile[]>([]);
  const upload = useUploadPatientFiles(patientId, visitId);
  const isUploading = upload.isPending;

  const addFiles = (files: FileList) => {
    const valid = Array.from(files).filter((file) => {
      const error = getFileError(file.size, file.type);
      if (error) toast.error(`${file.name} - ${error}`, { toasterId: "modal" });
      return !error;
    });
    setSelected((prev) => [
      ...prev,
      ...valid
        .filter((file) => !prev.some((p) => isSameFile(p.file, file)))
        .map((file) => ({ file, description: "" })),
    ]);
  };

  const updateDescription = (index: number, description: string) =>
    setSelected((prev) =>
      prev.map((item, i) => (i === index ? { ...item, description } : item)),
    );

  const removeFile = (index: number) =>
    setSelected((prev) => prev.filter((_, i) => i !== index));

  const handleUpload = () =>
    upload.mutate(selected, {
      onError: (error) => {
        // Keep only the failed files so they can be retried.
        setSelected(error.failures.map(({ item }) => item));
        toast.error(error.message, { toasterId: "modal" });
      },
      onSuccess: (_data, items) => {
        const count = items.length;
        toast.success(`Uploaded ${count} file${count === 1 ? "" : "s"}`);
        onClose();
      },
    });

  return (
    <Modal
      title="Upload Document"
      onClose={onClose}
      // Closing mid-upload would hide its outcome (and the failed files).
      canClose={!isUploading}
      maxWidthClassName="max-w-2xl"
    >
      <ModalToast />
      <div className="flex flex-col gap-3">
        {selected.length > 0 && (
          <ul className="flex flex-col divide-y divide-border border border-border">
            {selected.map((item, index) => (
              <SelectedFileRow
                // Unique, since the same file can't be added twice.
                key={`${item.file.name}-${item.file.size}-${item.file.lastModified}`}
                file={item.file}
                description={item.description}
                disabled={isUploading}
                onDescriptionChange={(text) => updateDescription(index, text)}
                onRemove={() => removeFile(index)}
              />
            ))}
          </ul>
        )}

        <FileDropzone onFiles={addFiles} disabled={isUploading} />

        <Button
          type="button"
          disabled={isUploading || selected.length === 0}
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
