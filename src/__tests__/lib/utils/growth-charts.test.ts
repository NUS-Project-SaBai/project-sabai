import {
  calculateAgeInMonths,
  isHeightBelowThirdPercentile,
  isWeightBelowThirdPercentile,
  nearestP3,
} from "@/lib/utils/growth-charts";
import { CDC_STATURE_FOR_AGE_P3 } from "@/lib/data/cdc-growth-p3";

describe("calculateAgeInMonths", () => {
  it("counts completed months only", () => {
    expect(
      calculateAgeInMonths(
        new Date("2018-03-15T00:00:00"),
        new Date("2020-03-14T00:00:00"),
      ),
    ).toBe(23);
    expect(
      calculateAgeInMonths(
        new Date("2018-03-15T00:00:00"),
        new Date("2020-03-15T00:00:00"),
      ),
    ).toBe(24);
  });
});

describe("nearestP3", () => {
  it("returns the closest CDC row for a half-month table", () => {
    const series = CDC_STATURE_FOR_AGE_P3[1];
    // Exact 24.0 month row for males.
    expect(nearestP3(series, 24)).toBeCloseTo(79.910844, 5);
    // Whole 36 months should snap to the nearby 35.5 / 36.5 rows.
    expect(nearestP3(series, 36)).toBeTypeOf("number");
  });
});

describe("CDC 3rd percentile checks", () => {
  it("flags stature below P3 and ignores stature above P3", () => {
    // ~5-year-old male (~60 months)
    expect(isHeightBelowThirdPercentile(95, "male", 60)).toBe(true);
    expect(isHeightBelowThirdPercentile(110, "male", 60)).toBe(false);
  });

  it("flags weight below P3 and ignores weight above P3", () => {
    expect(isWeightBelowThirdPercentile(12, "male", 60)).toBe(true);
    expect(isWeightBelowThirdPercentile(18, "male", 60)).toBe(false);
  });

  it("does not evaluate ages outside the CDC 2–20 year range", () => {
    expect(isHeightBelowThirdPercentile(70, "female", 12)).toBe(false);
    expect(isWeightBelowThirdPercentile(8, "female", 250)).toBe(false);
  });
});
