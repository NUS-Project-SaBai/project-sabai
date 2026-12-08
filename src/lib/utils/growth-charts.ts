import type { Gender } from "@/lib/constants/patients";
import {
  CDC_STATURE_FOR_AGE_P3,
  CDC_WEIGHT_FOR_AGE_P3,
  type CdcP3Series,
  type CdcSexCode,
} from "@/lib/data/cdc-growth-p3";

/** CDC stature/weight-for-age charts cover 24–240 months (2–20 years). */
export const CDC_GROWTH_MIN_AGE_MONTHS = 24;
export const CDC_GROWTH_MAX_AGE_MONTHS = 240;

/**
 * Age in whole months on a given date (today by default), matching CDC Agemos
 * units. Day-of-month leftovers are dropped so a child who is 24 months and 20
 * days is treated as 24 months.
 */
export function calculateAgeInMonths(
  dateOfBirth: Date,
  asOf: Date = new Date(),
): number {
  const birth = new Date(dateOfBirth);
  const now = new Date(asOf);

  let months =
    (now.getFullYear() - birth.getFullYear()) * 12 +
    (now.getMonth() - birth.getMonth());

  if (now.getDate() < birth.getDate()) {
    months -= 1;
  }

  return Math.max(0, months);
}

function toCdcSex(gender: Gender): CdcSexCode {
  return gender === "male" ? 1 : 2;
}

/**
 * Nearest CDC table row for the given age. The published tables skip most
 * whole-month ages after 24 months (24.0, then 24.5, 25.5, …), so we pick the
 * closest Agemos rather than requiring an exact match.
 */
export function nearestP3(
  series: CdcP3Series,
  ageMonths: number,
): number | null {
  if (series.length === 0) return null;

  let best = series[0]!;
  let bestDistance = Math.abs(best[0] - ageMonths);

  for (let i = 1; i < series.length; i++) {
    const point = series[i]!;
    const distance = Math.abs(point[0] - ageMonths);
    if (distance < bestDistance) {
      best = point;
      bestDistance = distance;
    } else if (distance > bestDistance) {
      // Series is sorted by age; once distance grows we can stop.
      break;
    }
  }

  return best[1];
}

function isBelowP3(
  seriesBySex: Record<CdcSexCode, CdcP3Series>,
  gender: Gender,
  ageMonths: number,
  value: number,
): boolean {
  if (
    ageMonths < CDC_GROWTH_MIN_AGE_MONTHS ||
    ageMonths > CDC_GROWTH_MAX_AGE_MONTHS ||
    !(value > 0)
  ) {
    return false;
  }

  const p3 = nearestP3(seriesBySex[toCdcSex(gender)], ageMonths);
  return p3 !== null && value < p3;
}

/** True when height (cm) is below the CDC stature-for-age 3rd percentile. */
export function isHeightBelowThirdPercentile(
  heightCm: number | null,
  gender: Gender,
  ageMonths: number,
): boolean {
  if (heightCm === null) return false;
  return isBelowP3(CDC_STATURE_FOR_AGE_P3, gender, ageMonths, heightCm);
}

/** True when weight (kg) is below the CDC weight-for-age 3rd percentile. */
export function isWeightBelowThirdPercentile(
  weightKg: number | null,
  gender: Gender,
  ageMonths: number,
): boolean {
  if (weightKg === null) return false;
  return isBelowP3(CDC_WEIGHT_FOR_AGE_P3, gender, ageMonths, weightKg);
}
