import {
  computeBmi,
  formatBloodPressure,
  formatDiabetes,
  classifyBloodPressure,
  hasLowHeightAndWeight,
  isFever,
  collectVitalClinicalFlags,
  formatScoliosisFlag,
  FEVER_THRESHOLD_C,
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

  it("returns Hypotension when either reading is at or below 90/60", () => {
    expect(classifyBloodPressure(90, 70)).toBe("Hypotension");
    expect(classifyBloodPressure(100, 60)).toBe("Hypotension");
    expect(classifyBloodPressure(85, 50)).toBe("Hypotension");
  });

  it("returns Pre-HTN when either reading reaches its threshold", () => {
    expect(classifyBloodPressure(130, 70)).toBe("Pre-HTN");
    expect(classifyBloodPressure(120, 80)).toBe("Pre-HTN");
  });

  it("returns HTN when either reading reaches its threshold", () => {
    expect(classifyBloodPressure(140, 70)).toBe("HTN");
    expect(classifyBloodPressure(120, 90)).toBe("HTN");
  });

  it("prefers high blood pressure over hypotension", () => {
    expect(classifyBloodPressure(150, 50)).toBe("HTN");
  });
});

describe("isFever", () => {
  it(`flags temperatures above ${FEVER_THRESHOLD_C}`, () => {
    expect(isFever(37.6)).toBe(true);
    expect(isFever(38)).toBe(true);
  });

  it("does not flag temperatures at or below the threshold", () => {
    expect(isFever(FEVER_THRESHOLD_C)).toBe(false);
    expect(isFever(36.8)).toBe(false);
  });

  it("ignores missing values", () => {
    expect(isFever(null)).toBe(false);
    expect(isFever(undefined)).toBe(false);
  });
});

describe("collectVitalClinicalFlags", () => {
  it("collects hypotension and fever flags", () => {
    const flags = collectVitalClinicalFlags({
      systolic: 88,
      diastolic: 55,
      temperature: 38.1,
    });

    expect(flags.map((flag) => flag.id)).toEqual(["hypotension", "fever"]);
  });

  it("flags CDC 3rd-percentile height and weight for age/sex", () => {
    // 5-year-old male: stature P3 ≈ 101.5 cm, weight P3 ≈ 14.3 kg near 60.5 mo
    const flags = collectVitalClinicalFlags({
      height: 95,
      weight: 12,
      dateOfBirth: new Date("2015-01-01T00:00:00"),
      gender: "male",
      asOf: new Date("2020-01-01T00:00:00"),
    });

    expect(flags.map((flag) => flag.id)).toEqual(["low-height", "low-weight"]);
  });

  it("does not flag average paediatric measurements", () => {
    const flags = collectVitalClinicalFlags({
      height: 110,
      weight: 18,
      dateOfBirth: new Date("2015-01-01T00:00:00"),
      gender: "male",
      asOf: new Date("2020-01-01T00:00:00"),
    });

    expect(flags).toEqual([]);
  });
});

describe("formatScoliosisFlag", () => {
  it("maps abnormal/normal to Yes/No", () => {
    expect(formatScoliosisFlag("abnormal")).toBe("Yes");
    expect(formatScoliosisFlag("normal")).toBe("No");
  });

  it("returns null when unset", () => {
    expect(formatScoliosisFlag(null)).toBeNull();
    expect(formatScoliosisFlag(undefined)).toBeNull();
  });
});
