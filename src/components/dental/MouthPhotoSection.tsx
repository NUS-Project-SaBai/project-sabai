import { useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { HiOutlineCamera } from "react-icons/hi2";
import FormSection from "@/components/interactive/inputs/FormSection";
import type { DentalConsultationFormApi } from "@/components/dental/DentalConsultationForm";
import { Button } from "@/components/interactive/Button/Button";
import TakePhotoModal, {
  type UploadedPhoto,
} from "@/components/patient-documents/TakePhotoModal";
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
    return <p className="text-sm text-slate-500">No photo taken yet.</p>;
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
 * Takes the mouth photo and shows the current one. The photo uploads as a patient document
 * straight away; its id goes into the form's `mouthPhotoFileId`, which links it on save.
 */
export function MouthPhotoSection({
  form,
  patientId,
  saved,
}: {
  form: DentalConsultationFormApi;
  patientId: number;
  /** The saved record's photo, if any. */
  saved: SavedPhoto | null;
}) {
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  // The just-taken photo, shown from memory until the record is saved.
  const [pending, setPending] = useState<UploadedPhoto | null>(null);

  return (
    <FormSection
      title="Mouth Photo"
      description="A photo of the patient's mouth. It is also saved to the patient's documents."
    >
      <form.Subscribe selector={(state) => state.values.mouthPhotoFileId}>
        {(mouthPhotoFileId) => {
          const isUnsaved =
            pending?.fileId === mouthPhotoFileId &&
            mouthPhotoFileId !== saved?.mouthPhotoFileId;

          return (
            <div className="flex flex-col items-center gap-3">
              <PhotoPreview
                mouthPhotoFileId={mouthPhotoFileId}
                src={photoSrc(mouthPhotoFileId, pending, saved)}
              />
              {isUnsaved ? (
                <p className="text-sm text-amber-700">
                  Save the dental consultation to attach this photo.
                </p>
              ) : null}
              <Button
                colour="emerald"
                title={
                  mouthPhotoFileId === null ? "Take Photo" : "Retake Photo"
                }
                icon={<HiOutlineCamera className="h-5 w-5" />}
                onClick={() => setIsCameraOpen(true)}
              />
            </div>
          );
        }}
      </form.Subscribe>

      {/* Portalled out of the dental <form> so Enter in the description box doesn't submit it. */}
      {isCameraOpen
        ? createPortal(
            <TakePhotoModal
              patientId={patientId}
              title="Take Mouth Photo"
              defaultDescription="Mouth photo"
              onUploaded={(photo) => {
                setPending(photo);
                form.setFieldValue("mouthPhotoFileId", photo.fileId);
              }}
              onClose={() => setIsCameraOpen(false)}
            />,
            document.body,
          )
        : null}
    </FormSection>
  );
}
