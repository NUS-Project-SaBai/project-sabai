import { useState } from "react";
import dynamic from "next/dynamic";
import {
  HiOutlineArrowUpTray,
  HiOutlineCamera,
  HiOutlineEye,
} from "react-icons/hi2";
import { Button } from "@/components/interactive/Button/Button";

// Each modal is only mounted after its button is pressed. Code-splitting them
// keeps upload/camera/file-viewing code out of the pages that render this bar.
const UploadDocumentsModal = dynamic(() => import("./UploadDocumentsModal"), {
  ssr: false,
});
const ViewDocumentsModal = dynamic(() => import("./ViewDocumentsModal"), {
  ssr: false,
});
const TakePhotoModal = dynamic(() => import("./TakePhotoModal"), {
  ssr: false,
});

/**
 * Upload Document and View Documents buttons for a patient. Self-contained so it can sit on
 * any page that shows a patient. `showTakePhoto` adds a button that uploads a camera photo.
 */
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
    // Equal-width column: full width on mobile, as wide as the widest button from sm up.
    <div className="flex w-full flex-col gap-2 sm:w-auto">
      <Button
        colour="emerald"
        title="Upload Document"
        icon={<HiOutlineArrowUpTray className="h-5 w-5" />}
        onClick={() => setOpenModal("upload")}
      />
      {showTakePhoto && (
        <Button
          colour="emerald"
          title="Take Photo"
          icon={<HiOutlineCamera className="h-5 w-5" />}
          onClick={() => setOpenModal("photo")}
        />
      )}
      <Button
        colour="indigo"
        title="View Documents"
        icon={<HiOutlineEye className="h-5 w-5" />}
        onClick={() => setOpenModal("view")}
      />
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
