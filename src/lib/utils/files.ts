import {
  ALLOWED_FILE_TYPES,
  ALLOWED_IMAGE_TYPES,
  MAX_FILE_SIZE_BYTES,
} from "@/lib/constants/files";

function getTypedFileError(
  size: number,
  contentType: string | undefined,
  allowedTypes: readonly string[],
  typeError: string,
) {
  if (size === 0) return "File is empty";
  if (size > MAX_FILE_SIZE_BYTES) return "File is too large!";
  if (!allowedTypes.includes(contentType ?? "")) return typeError;
  return null;
}

/**
 * Why a file can't be uploaded, or null if it can. Shared by the upload form and the files
 * router so both give the same message.
 */
export function getFileError(size: number, contentType: string | undefined) {
  return getTypedFileError(
    size,
    contentType,
    ALLOWED_FILE_TYPES,
    "Only PDF, JPEG, PNG and DOCX files are allowed",
  );
}

/** Like `getFileError`, but only JPEG/PNG — for mouth photos and other image-only uploads. */
export function getImageFileError(
  size: number,
  contentType: string | undefined,
) {
  return getTypedFileError(
    size,
    contentType,
    ALLOWED_IMAGE_TYPES,
    "Only JPEG and PNG images are allowed",
  );
}

/**
 * Converts a base64 encoded string (or data URL) to bytes.
 */
export function toBytes(str: string): Uint8Array<ArrayBuffer> {
  const base64data = str.includes(",") ? str.split(",")[1] : str;
  const binary = atob(base64data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Turns a base64 data URL (e.g. a webcam capture) into a File. */
export function dataUrlToFile(dataUrl: string, filename: string): File {
  const [header, base64] = dataUrl.split(",");
  const mimeType = header.match(/:(.*?);/)?.[1] ?? "image/jpeg";
  const bytes = toBytes(base64);
  return new File([bytes], filename, { type: mimeType });
}

/** Reads a File as a data URL for local image previews. */
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read file"));
    };
    reader.onerror = () =>
      reject(reader.error ?? new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}
