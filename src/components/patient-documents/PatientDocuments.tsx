import { useState } from "react";
import dynamic from "next/dynamic";
import { Camera, FileText, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";

// Code-split: the modals only mount after their button is pressed.
const UploadDocumentsModal = dynamic(() => import("./UploadDocumentsModal"), {
  ssr: false,
});
const ViewDocumentsModal = dynamic(() => import("./ViewDocumentsModal"), {
  ssr: false,
});
const TakePhotoModal = dynamic(() => import("./TakePhotoModal"), {
  ssr: false,
});

export default function PatientDocuments({
  patientId,
  showTakePhoto = false,
}: {
  patientId: number;
  showTakePhoto?: boolean;
}) {
  const [openModal, setOpenModal] = useState<
    "upload" | "photo" | "view" | null
  >(null);
  const closeModal = () => setOpenModal(null);

  return (
    <div
      role="group"
      aria-label="Patient documents"
      className="flex flex-wrap gap-2 max-sm:w-full max-sm:[&>[data-slot=button]]:flex-1"
    >
      <Button variant="outline" onClick={() => setOpenModal("view")}>
        <FileText aria-hidden="true" />
        View Documents
      </Button>
      <Button variant="outline" onClick={() => setOpenModal("upload")}>
        <Upload aria-hidden="true" />
        Upload Document
      </Button>
      {showTakePhoto && (
        <Button variant="outline" onClick={() => setOpenModal("photo")}>
          <Camera aria-hidden="true" />
          Take Photo
        </Button>
      )}
      {openModal === "upload" && (
        <UploadDocumentsModal patientId={patientId} onClose={closeModal} />
      )}
      {openModal === "photo" && (
        <TakePhotoModal patientId={patientId} onClose={closeModal} />
      )}
      {openModal === "view" && (
        <ViewDocumentsModal patientId={patientId} onClose={closeModal} />
      )}
    </div>
  );
}
