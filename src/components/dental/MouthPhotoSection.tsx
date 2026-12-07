import { useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { Camera } from "lucide-react";
import { AppPanel } from "@/components/app/AppPanel";
import { dentalSection } from "@/components/dental/sections";
import type { DentalConsultationFormApi } from "@/components/dental/DentalConsultationForm";
import { Button } from "@/components/ui/button";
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
    return <p className="text-sm text-muted-foreground">No photo taken yet.</p>;
  }
  if (src === null) {
    return (
      <p className="text-sm text-muted-foreground">
        This photo is no longer available. It may have been deleted from the
        patient&apos;s documents.
      </p>
    );
  }
  return (
    <div className="relative aspect-square w-full max-w-xs overflow-hidden border border-border bg-muted">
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
    <AppPanel
      id="mouth-photo"
      title={dentalSection("mouth-photo").title}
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
                <p className="text-sm text-warning">
                  Save the dental consultation to attach this photo.
                </p>
              ) : null}
              <Button
                type="button"
                onClick={() => setIsCameraOpen(true)}
              >
                <Camera aria-hidden />
                {mouthPhotoFileId === null ? "Take Photo" : "Retake Photo"}
              </Button>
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
    </AppPanel>
  );
}
