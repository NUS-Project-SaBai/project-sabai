import { useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { useFormContext, useWatch } from "react-hook-form";
import { HiOutlineCamera } from "react-icons/hi2";
import FormSection from "@/components/interactive/inputs/FormSection";
import { Button } from "@/components/interactive/Button/Button";
import TakePhotoModal from "@/components/patient-documents/TakePhotoModal";

type PendingPhoto = { fileId: number; dataUrl: string };

/**
 * Takes the mouth photo and shows the current one. The photo uploads as a patient document
 * straight away; its id goes into the form's `imageFileId`, which links it on save.
 *
 * **Important:** Must be rendered inside a `FormProvider` whose values include `imageFileId`.
 */
export function MouthPhotoSection({
  patientId,
  saved,
}: {
  patientId: number;
  /** The saved record's photo, if any. */
  saved: { imageFileId: number | null; imageUrl: string | null } | null;
}) {
  const { control, setValue } = useFormContext<{
    imageFileId: number | null;
  }>();
  const imageFileId = useWatch({ control, name: "imageFileId" });
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  // The just-taken photo, shown from memory until the record is saved.
  const [pending, setPending] = useState<PendingPhoto | null>(null);

  const isPending = pending !== null && pending.fileId === imageFileId;
  const isSaved = imageFileId !== null && imageFileId === saved?.imageFileId;
  const src = isPending ? pending.dataUrl : isSaved ? saved?.imageUrl : null;

  const onUploaded = (photo: PendingPhoto) => {
    setPending(photo);
    setValue("imageFileId", photo.fileId, { shouldDirty: true });
  };

  return (
    <FormSection
      title="Mouth Photo"
      description="A photo of the patient's mouth. It is also saved to the patient's documents."
    >
      <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-end">
        {src ? (
          <div className="relative aspect-square w-full max-w-xs overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
            <Image
              src={src}
              alt="Patient's mouth"
              fill
              unoptimized
              className="object-cover"
            />
          </div>
        ) : (
          <p className="text-sm text-slate-500">
            {imageFileId === null
              ? "No photo taken yet."
              : "This photo is no longer available. It may have been deleted from the patient's documents."}
          </p>
        )}
        <div className="flex flex-col gap-2">
          {isPending && !isSaved && (
            <p className="text-sm text-amber-700">
              Save the dental consultation to attach this photo.
            </p>
          )}
          <Button
            colour="emerald"
            title={imageFileId === null ? "Take Photo" : "Retake Photo"}
            icon={<HiOutlineCamera className="h-5 w-5" />}
            onClick={() => setIsCameraOpen(true)}
          />
        </div>
      </div>

      {/* Portalled out of the dental <form> so Enter in the description box doesn't submit it. */}
      {isCameraOpen &&
        createPortal(
          <TakePhotoModal
            patientId={patientId}
            title="Take Mouth Photo"
            defaultDescription="Mouth photo"
            onUploaded={onUploaded}
            onClose={() => setIsCameraOpen(false)}
          />,
          document.body,
        )}
    </FormSection>
  );
}
