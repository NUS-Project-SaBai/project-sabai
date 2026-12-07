export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25MB

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png"] as const;
export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

export const ALLOWED_FILE_TYPES = [
  "application/pdf",
  ...ALLOWED_IMAGE_TYPES,
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;
export type AllowedFileType = (typeof ALLOWED_FILE_TYPES)[number];
