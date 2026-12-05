import {
  blankToNull,
  blankToOmitted,
  TEXT_MAX_LENGTH,
} from "@/lib/validation/text";

describe("TEXT_MAX_LENGTH", () => {
  it("matches the varchar(255) storage bound", () => {
    expect(TEXT_MAX_LENGTH).toBe(255);
  });
});

describe("blankToNull", () => {
  it("trims a value and keeps its text", () => {
    expect(blankToNull("  Panadol  ")).toBe("Panadol");
  });

  it("stores blank text as null so it clears the column", () => {
    expect(blankToNull("")).toBeNull();
    expect(blankToNull("   ")).toBeNull();
  });

  it("treats a missing value as null", () => {
    expect(blankToNull(undefined)).toBeNull();
    expect(blankToNull(null)).toBeNull();
  });
});

describe("blankToOmitted", () => {
  it("trims a value and keeps its text", () => {
    expect(blankToOmitted("  Panadol  ")).toBe("Panadol");
  });

  it("omits blank text so a partial update leaves the column untouched", () => {
    expect(blankToOmitted("")).toBeUndefined();
    expect(blankToOmitted("   ")).toBeUndefined();
  });

  it("omits a missing value", () => {
    expect(blankToOmitted(undefined)).toBeUndefined();
    expect(blankToOmitted(null)).toBeUndefined();
  });
});
