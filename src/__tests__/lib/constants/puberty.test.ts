import {
  ALL_PUBERTY_ITEMS,
  PUBERTY_AGE_PAIRS,
  PUBERTY_FIELDS_BY_GENDER,
  PUBERTY_ITEMS_BY_GENDER,
  VITAL_PUBERTY_FLAGS_BY_GENDER,
} from "@/lib/constants/puberty";

describe("puberty milestone table", () => {
  it("derives each gender's flags from the same table the UI renders", () => {
    for (const gender of ["male", "female"] as const) {
      expect(PUBERTY_FIELDS_BY_GENDER[gender]).toEqual(
        PUBERTY_ITEMS_BY_GENDER[gender].map(({ flag }) => flag),
      );
    }
  });

  it("keeps registration screening gender-scoped", () => {
    expect(PUBERTY_FIELDS_BY_GENDER.male).toEqual(["voiceChange", "pubarche"]);
    expect(PUBERTY_FIELDS_BY_GENDER.female).toEqual(["menarche", "thelarche"]);
    expect(ALL_PUBERTY_ITEMS).toHaveLength(4);
  });

  it("gives every milestone a matching age field and label", () => {
    for (const item of ALL_PUBERTY_ITEMS) {
      expect(item.age).toBe(`${item.flag}Age`);
      expect(item.label).not.toBe("");
      expect(item.ageLabel).not.toBe("");
    }
  });

  it("adds the vitals-only milestone only to the male vitals scope", () => {
    expect(PUBERTY_AGE_PAIRS).toContainEqual({
      flag: "testicularGrowth",
      age: "testicularGrowthAge",
    });
    expect(VITAL_PUBERTY_FLAGS_BY_GENDER.male).toContain("testicularGrowth");
    expect(VITAL_PUBERTY_FLAGS_BY_GENDER.female).not.toContain(
      "testicularGrowth",
    );
    // Registration still does not screen for it.
    expect(PUBERTY_FIELDS_BY_GENDER.male).not.toContain("testicularGrowth");
  });
});
