import { ALLOWED_FILE_TYPES, MAX_FILE_SIZE_BYTES } from "@/lib/constants/files";

/**
 * Why a file can't be uploaded, or null if it can. Shared by the upload form and the files
 * router so both give the same message.
 */
export function getFileError(size: number, contentType: string | undefined) {
  if (size === 0) return "File is empty";
  if (size > MAX_FILE_SIZE_BYTES) return "File is too large!";
  if (!(ALLOWED_FILE_TYPES as readonly unknown[]).includes(contentType))
    return "Only PDF, JPEG, PNG and DOCX files are allowed";
  return null;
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
