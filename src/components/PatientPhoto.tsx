import { useState } from "react";
import Image from "next/image";
import { cn } from "cn";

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

/**
 * A square patient photo, `size` pixels wide (40 by default, the list size),
 * falling back to the default avatar when there is none or it fails to load.
 */
export function PatientPhoto({
  pictureUrl,
  size = 40,
  alt = "",
  className,
}: {
  pictureUrl: string | null | undefined;
  size?: number;
  alt?: string;
  className?: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  // "" (no photo stored) is not a photo URL.
  const showPhoto = Boolean(pictureUrl?.trim()) && pictureUrl !== failedUrl;

  return (
    <Image
      src={
        showPhoto && pictureUrl
          ? withCloudinaryThumbnail(pictureUrl, size)
          : DEFAULT_PHOTO
      }
      unoptimized
      alt={alt}
      width={size}
      height={size}
      onError={() => setFailedUrl(pictureUrl ?? null)}
      style={{ width: size, height: size }}
      className={cn(
        "shrink-0 rounded-md border border-border bg-muted object-cover",
        className,
      )}
    />
  );
}
