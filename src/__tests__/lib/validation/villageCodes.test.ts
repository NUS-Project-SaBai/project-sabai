import {
  COLOR_HEX_REGEX,
  villageCodeFormSchema,
} from "@/lib/validation/villageCodes";

describe("COLOR_HEX_REGEX", () => {
  it.each(["#fff", "#FFFFFF", "#2ecc71"])("accepts %s", (color) => {
    expect(COLOR_HEX_REGEX.test(color)).toBe(true);
  });

  it.each(["fff", "#ffff", "#gggggg", "#FFFFFFF"])("rejects %s", (color) => {
    expect(COLOR_HEX_REGEX.test(color)).toBe(false);
  });
});

describe("villageCodeFormSchema", () => {
  const valid = {
    code: "V001",
    name: "Central Village",
    colorHex: "#3b82f6",
    isVisible: true,
  };

  it("accepts a valid village code", () => {
    expect(villageCodeFormSchema.parse(valid)).toEqual(valid);
  });

  it("trims code and name", () => {
    expect(
      villageCodeFormSchema.parse({
        ...valid,
        code: "  V001 ",
        name: "  Central Village  ",
      }),
    ).toMatchObject({ code: "V001", name: "Central Village" });
  });

  it.each([
    ["code", ""],
    ["code", "   "],
    ["name", ""],
    ["name", "   "],
  ])("requires a non-blank %s", (field, value) => {
    expect(
      villageCodeFormSchema.safeParse({ ...valid, [field]: value }).success,
    ).toBe(false);
  });

  it("rejects code and name longer than the varchar bound", () => {
    for (const field of ["code", "name"] as const) {
      expect(
        villageCodeFormSchema.safeParse({ ...valid, [field]: "a".repeat(256) })
          .success,
      ).toBe(false);
    }
  });

  it("rejects an invalid hex colour", () => {
    expect(
      villageCodeFormSchema.safeParse({ ...valid, colorHex: "blue" }).success,
    ).toBe(false);
  });
});
