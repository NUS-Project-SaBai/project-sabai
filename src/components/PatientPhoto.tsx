import { useState } from "react";
import Image from "next/image";
import { cn } from "cn";
import Modal from "@/components/interactive/Modal";

const DEFAULT_PHOTO = "/default-profile.svg";

/**
 * Asks Cloudinary for a resized copy instead of the multi-megabyte original.
 * Other URLs are returned unchanged.
 */
function withCloudinaryThumbnail(url: string, width: number) {
  const marker = "/image/upload/";
  if (!url.includes("res.cloudinary.com") || !url.includes(marker)) {
    return url;
  }
  // Don't stack transformations if the URL already has one.
  if (/\/image\/upload\/(?:[^/]*,)?(?:w_|c_)/.test(url)) {
    return url;
  }
  return url.replace(
    marker,
    `${marker}w_${Math.ceil(width)},c_limit,f_auto,q_auto,dpr_auto/`,
  );
}

/** Width requested for the enlarged photo: sharp in a phone-wide dialog. */
const ZOOMED_WIDTH = 800;

/**
 * A square patient photo, `size` pixels wide (40 by default, the list size),
 * falling back to the default avatar when there is none or it fails to load.
 *
 * `zoomable` (patient banners, scan-face matches) makes a real photo a button
 * that opens it large in a dialog, to check a face against the patient in
 * front of you. Keep it off in rows where a click opens the patient.
 */
export function PatientPhoto({
  pictureUrl,
  size = 40,
  alt = "",
  className,
  zoomable = false,
  name,
}: {
  pictureUrl: string | null | undefined;
  size?: number;
  alt?: string;
  className?: string;
  zoomable?: boolean;
  /** The patient's name, for the enlarge button and dialog title. */
  name?: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState(false);
  // "" (no photo stored) is not a photo URL.
  const showPhoto = Boolean(pictureUrl?.trim()) && pictureUrl !== failedUrl;

  const image = (
    <Image
      src={
        showPhoto && pictureUrl
          ? withCloudinaryThumbnail(pictureUrl, size)
          : DEFAULT_PHOTO
      }
      unoptimized
      alt={zoomable && showPhoto ? "" : alt}
      width={size}
      height={size}
      onError={() => setFailedUrl(pictureUrl ?? null)}
      style={{ width: size, height: size }}
      className={cn(
        "shrink-0 rounded-md border border-border bg-muted object-cover",
        !(zoomable && showPhoto) && className,
      )}
    />
  );

  if (!zoomable || !showPhoto || !pictureUrl) return image;

  return (
    <>
      <button
        type="button"
        aria-label={`Enlarge photo${name ? ` of ${name}` : ""}`}
        aria-haspopup="dialog"
        onClick={(event) => {
          // Photos can sit inside links and clickable rows.
          event.preventDefault();
          event.stopPropagation();
          setZoomed(true);
        }}
        className={cn(
          "relative z-[1] shrink-0 cursor-zoom-in rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          className,
        )}
      >
        {image}
      </button>
      {zoomed ? (
        <Modal
          title={name ?? "Patient photo"}
          maxWidthClassName="max-w-lg"
          onClose={() => setZoomed(false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary resizes it */}
          <img
            src={withCloudinaryThumbnail(pictureUrl, ZOOMED_WIDTH)}
            alt={name ? `Photo of ${name}` : "Patient photo"}
            className="mx-auto max-h-[70dvh] w-full bg-muted object-contain"
          />
        </Modal>
      ) : null}
    </>
  );
}
