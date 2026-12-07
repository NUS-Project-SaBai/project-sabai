import {
  ALLOWED_FILE_TYPES,
  ALLOWED_IMAGE_TYPES,
  MAX_FILE_SIZE_BYTES,
} from "@/lib/constants/files";
import { getFileError, getImageFileError } from "@/lib/utils/files";

const TYPE_ERROR = "Only PDF, JPEG, PNG and DOCX files are allowed";
const IMAGE_TYPE_ERROR = "Only JPEG and PNG images are allowed";

describe("getFileError", () => {
  it.each(ALLOWED_FILE_TYPES)("allows %s", (type) => {
    expect(getFileError(1, type)).toBeNull();
  });

  it.each([
    [0, "application/pdf", "File is empty"],
    [MAX_FILE_SIZE_BYTES, "application/pdf", null],
    [MAX_FILE_SIZE_BYTES + 1, "application/pdf", "File is too large!"],
    [1, "text/plain", TYPE_ERROR],
    [1, "", TYPE_ERROR],
    [1, undefined, TYPE_ERROR],
  ])("size %s, type %s -> %s", (size, type, expected) => {
    expect(getFileError(size, type)).toBe(expected);
  });
});

describe("getImageFileError", () => {
  it.each(ALLOWED_IMAGE_TYPES)("allows %s", (type) => {
    expect(getImageFileError(1, type)).toBeNull();
  });

  it.each([
    [0, "image/jpeg", "File is empty"],
    [MAX_FILE_SIZE_BYTES, "image/png", null],
    [MAX_FILE_SIZE_BYTES + 1, "image/jpeg", "File is too large!"],
    [1, "application/pdf", IMAGE_TYPE_ERROR],
    [1, "text/plain", IMAGE_TYPE_ERROR],
    [1, "", IMAGE_TYPE_ERROR],
    [1, undefined, IMAGE_TYPE_ERROR],
  ])("size %s, type %s -> %s", (size, type, expected) => {
    expect(getImageFileError(size, type)).toBe(expected);
  });
});
