import { ImgProps } from "next/dist/shared/lib/get-img-props";
import Image from "next/image";
import { usePatientPhoto } from "@/lib/api/patientPhoto";

/**
 * Displays a patient's photo, or a default image when they have none.
 * Defaults to a 128x128 pixel thumbnail, the standard size for patient list
 * views. Passing `className` replaces the default styling entirely.
 *
 * The photo is fetched through the authenticated API (see `usePatientPhoto`);
 * `hasPhoto` lets the component skip the request entirely when the patient
 * record says no photo exists.
 */
export function PatientPhoto({
  patientId,
  hasPhoto = false,
  ...imgProps
}: { patientId: string; hasPhoto?: boolean } & Partial<ImgProps>) {
  const pictureUrl = usePatientPhoto(patientId, hasPhoto);

  return (
    <Image
      src={pictureUrl ?? "/default-profile.webp"}
      unoptimized={true}
      alt="Patient Photo"
      height={128}
      width={128}
      className="h-32 w-32 max-w-none shrink-0 rounded-lg border border-slate-200 object-cover"
      {...imgProps}
    />
  );
}
