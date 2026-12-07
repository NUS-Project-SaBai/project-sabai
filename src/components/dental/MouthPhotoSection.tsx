import { useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { useFormContext, useWatch } from "react-hook-form";
import { HiOutlineArrowUpTray, HiOutlineCamera } from "react-icons/hi2";
import FormSection from "@/components/interactive/inputs/FormSection";
import { Button } from "@/components/interactive/Button/Button";
import TakePhotoModal, {
  type UploadedPhoto,
} from "@/components/patient-documents/TakePhotoModal";
import UploadPhotoModal from "@/components/patient-documents/UploadPhotoModal";
import type { RouterOutput } from "@/utils/trpc";

type SavedPhoto = Pick<
  NonNullable<RouterOutput["dentalRouter"]["getByVisitId"]>,
  "mouthPhotoFileId" | "mouthPhotoUrl"
>;

/**
 * Where to show the form's photo from: the just-taken image until the record is saved with it,
 * then the saved record's view link (`null` once its file is deleted).
 */
function photoSrc(
  mouthPhotoFileId: number | null,
  pending: UploadedPhoto | null,
  saved: SavedPhoto | null,
) {
  if (pending !== null && pending.fileId === mouthPhotoFileId) {
    return pending.dataUrl;
  }
  if (saved !== null && saved.mouthPhotoFileId === mouthPhotoFileId) {
    return saved.mouthPhotoUrl;
  }
  return null;
}

/** The photo, or why there isn't one. */
function PhotoPreview({
  mouthPhotoFileId,
  src,
}: {
  mouthPhotoFileId: number | null;
  src: string | null;
}) {
  if (mouthPhotoFileId === null) {
    return <p className="text-sm text-slate-500">No photo yet.</p>;
  }
  if (src === null) {
    return (
      <p className="text-sm text-slate-500">
        This photo is no longer available. It may have been deleted from the
        patient&apos;s documents.
      </p>
    );
  }
  return (
    <div className="relative aspect-square w-full max-w-xs overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
      <Image
        src={src}
        alt="Patient's mouth"
        fill
        unoptimized
        className="object-cover"
      />
    </div>
  );
}

/**
 * Takes or uploads the mouth photo and shows the current one. The photo uploads as a patient
 * document straight away; its id goes into the form's `mouthPhotoFileId`, which links it on save.
 *
 * **Important:** Must be rendered inside a `FormProvider` whose values include `mouthPhotoFileId`.
 */
export function MouthPhotoSection({
  patientId,
  saved,
}: {
  patientId: number;
  /** The saved record's photo, if any. */
  saved: SavedPhoto | null;
}) {
  const { control, setValue } = useFormContext<{
    mouthPhotoFileId: number | null;
  }>();
  const mouthPhotoFileId = useWatch({ control, name: "mouthPhotoFileId" });
  const [openModal, setOpenModal] = useState<"camera" | "upload" | null>(null);
  // The just-chosen photo, shown from memory until the record is saved.
  const [pending, setPending] = useState<UploadedPhoto | null>(null);

  const isUnsaved =
    pending?.fileId === mouthPhotoFileId &&
    mouthPhotoFileId !== saved?.mouthPhotoFileId;

  const onUploaded = (photo: UploadedPhoto) => {
    setPending(photo);
    setValue("mouthPhotoFileId", photo.fileId, { shouldDirty: true });
  };

  return (
    <FormSection
      title="Mouth Photo"
      description="A photo of the patient's mouth. Take one with the camera or upload a JPEG/PNG. It is also saved to the patient's documents."
    >
      {/* Photo first, then the actions below it, like the face scan photo. */}
      <div className="flex flex-col items-center gap-3">
        <PhotoPreview
          mouthPhotoFileId={mouthPhotoFileId}
          src={photoSrc(mouthPhotoFileId, pending, saved)}
        />
        {isUnsaved && (
          <p className="text-sm text-amber-700">
            Save the dental consultation to attach this photo.
          </p>
        )}
        <div className="flex w-full max-w-xs flex-col gap-2">
          <Button
            colour="emerald"
            title={mouthPhotoFileId === null ? "Take Photo" : "Retake Photo"}
            icon={<HiOutlineCamera className="h-5 w-5" />}
            onClick={() => setOpenModal("camera")}
          />
          <Button
            colour="emerald"
            title="Upload Image"
            icon={<HiOutlineArrowUpTray className="h-5 w-5" />}
            onClick={() => setOpenModal("upload")}
          />
        </div>
      </div>

      {/* Portalled out of the dental <form> so Enter in the description box doesn't submit it. */}
      {openModal === "camera" &&
        createPortal(
          <TakePhotoModal
            patientId={patientId}
            title="Take Mouth Photo"
            defaultDescription="Mouth photo"
            onUploaded={onUploaded}
            onClose={() => setOpenModal(null)}
          />,
          document.body,
        )}
      {openModal === "upload" &&
        createPortal(
          <UploadPhotoModal
            patientId={patientId}
            title="Upload Mouth Photo"
            defaultDescription="Mouth photo"
            onUploaded={onUploaded}
            onClose={() => setOpenModal(null)}
          />,
          document.body,
        )}
    </FormSection>
  );
}
