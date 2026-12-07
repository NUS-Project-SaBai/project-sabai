import {
  computeBmi,
  formatBloodPressure,
  formatDiabetes,
  classifyBloodPressure,
  hasLowHeightAndWeight,
} from "@/lib/utils/vitals";

describe("computeBmi", () => {
  it("computes BMI to two decimal places", () => {
    // 70kg at 175cm => 22.857... => "22.86" (rounded to 2 decimal places)
    expect(computeBmi("175", "70")).toBe("22.86");
  });

  it("returns a placeholder when height is missing", () => {
    expect(computeBmi(null, "70")).toBe("Invalid/Missing Height or Weight");
  });

  it("returns a placeholder when weight is missing", () => {
    expect(computeBmi("175", null)).toBe("Invalid/Missing Height or Weight");
  });

  it("returns a placeholder for non-numeric or zero values", () => {
    expect(computeBmi("abc", "70")).toBe("Invalid/Missing Height or Weight");
    expect(computeBmi("0", "70")).toBe("Invalid/Missing Height or Weight");
  });
});

describe("hasLowHeightAndWeight", () => {
  it("flags both measurements below the growth chart range", () => {
    expect(hasLowHeightAndWeight(79.9, 9.99)).toBe(true);
  });

  it("does not flag when only one measurement is below range", () => {
    expect(hasLowHeightAndWeight(79.9, 10)).toBe(false);
    expect(hasLowHeightAndWeight(80, 9.99)).toBe(false);
  });

  it("does not flag missing or zero measurements", () => {
    expect(hasLowHeightAndWeight(null, 9)).toBe(false);
    expect(hasLowHeightAndWeight(70, null)).toBe(false);
    expect(hasLowHeightAndWeight(0, 0)).toBe(false);
  });
});

describe("formatBloodPressure", () => {
  it("formats present readings", () => {
    expect(formatBloodPressure(120, 80)).toBe("120 / 80");
  });

  it("uses a dash for an individually missing value", () => {
    expect(formatBloodPressure(null, 80)).toBe("- / 80");
    expect(formatBloodPressure(120, null)).toBe("120 / -");
  });

  it("collapses to a single dash when both readings are missing", () => {
    expect(formatBloodPressure(undefined, undefined)).toBe("-");
    expect(formatBloodPressure(null, null)).toBe("-");
  });
});

describe("formatDiabetes", () => {
  it("maps booleans to Yes/No", () => {
    expect(formatDiabetes(true)).toBe("Yes");
    expect(formatDiabetes(false)).toBe("No");
  });

  it("maps null to the not-asked placeholder", () => {
    expect(formatDiabetes(null)).toBe("Not Applicable");
  });
});

describe("classifyBloodPressure", () => {
  it("returns null for normal readings", () => {
    expect(classifyBloodPressure(120, 70)).toBeNull();
  });

  it("returns Pre-HTN when either reading reaches its threshold", () => {
    expect(classifyBloodPressure(130, 70)).toBe("Pre-HTN");
    expect(classifyBloodPressure(120, 80)).toBe("Pre-HTN");
  });

  it("returns HTN when either reading reaches its threshold", () => {
    expect(classifyBloodPressure(140, 70)).toBe("HTN");
    expect(classifyBloodPressure(120, 90)).toBe("HTN");
  });
});
