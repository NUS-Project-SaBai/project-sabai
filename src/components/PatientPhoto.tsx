import { ImgProps } from "next/dist/shared/lib/get-img-props";
import Image from "next/image";

/**
 * Cloudinary stores the original upload, which can be many megabytes. The UI
 * only ever shows patient photos at a few hundred pixels, so ask Cloudinary
 * for a resized, auto-format copy instead of downloading the full image.
 *
 * Non-Cloudinary URLs (including the bundled default photo) are returned
 * unchanged.
 */
function withCloudinaryThumbnail(url: string, width: number) {
  const marker = "/image/upload/";
  if (!url.includes("res.cloudinary.com") || !url.includes(marker)) {
    return url;
  }
  // Don't stack transformations if the caller already supplied one.
  if (/\/image\/upload\/(?:[^/]*,)?(?:w_|c_)/.test(url)) {
    return url;
  }
  const roundedWidth = Math.max(1, Math.ceil(width));
  return url.replace(
    marker,
    `${marker}w_${roundedWidth},c_limit,f_auto,q_auto,dpr_auto/`,
  );
}

/**
 * PatientPhoto component displays a patient's photo, or a default image if the src is missing.
 * Defaults to a 128x128 pixel thumbnail, the standard size for patient list views.
 * Passing `className` replaces the default styling entirely.
 * @param pictureUrl - The URL of the patient's photo.
 * @param imgProps - Additional image properties to be passed to the Image component.
 * @returns The PatientPhoto component.
 */
export function PatientPhoto({
  pictureUrl,
  alt = "",
  ...imgProps
}: { pictureUrl: string | null } & Partial<ImgProps>) {
  const requestedWidth = Number(imgProps.width) || 128;

  return (
    <Image
      src={
        pictureUrl
          ? withCloudinaryThumbnail(pictureUrl, requestedWidth)
          : "/default-profile.svg"
      }
      unoptimized={true}
      alt={alt}
      height={128}
      width={128}
      className="h-32 w-32 max-w-none shrink-0 rounded-lg border border-slate-200 object-cover"
      {...imgProps}
    />
  );
}
