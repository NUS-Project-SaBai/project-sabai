import { capitalise } from "@/lib/utils/string";

describe("capitalise", () => {
  it("upper-cases the first character", () => {
    expect(capitalise("female")).toBe("Female");
  });

  it("leaves the rest of the string unchanged", () => {
    expect(capitalise("imagingDiagnostics")).toBe("ImagingDiagnostics");
  });

  it("returns an empty string unchanged", () => {
    expect(capitalise("")).toBe("");
  });
});
