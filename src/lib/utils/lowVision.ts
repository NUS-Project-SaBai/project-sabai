export const ACUITY_FIELDS = [
  "rightEyeDegree",
  "leftEyeDegree",
  "rightEyeDegreeAfterGlasses",
  "leftEyeDegreeAfterGlasses",
] as const;
export type AcuityField = (typeof ACUITY_FIELDS)[number];

export type LowVisionAnswers = {
  fingers: boolean | null;
  hand: boolean | null;
  light: boolean | null;
};
export type LowVisionResults = Partial<
  Record<AcuityField, LowVisionAnswers | null>
>;

export const BLANK_LOW_VISION: LowVisionAnswers = {
  fingers: null,
  hand: null,
  light: null,
};

/** Keep the existing acuity notation while retaining every independent answer. */
export function lowVisionAcuity(answers: LowVisionAnswers): string {
  if (answers.fingers === true) return "CF";
  if (answers.hand === true) return "HM";
  if (answers.light === true) return "LP";
  return answers.light === false ? "NLP" : "";
}

/** Legacy codes record the completed checks only; later checks were skipped. */
export function legacyLowVisionAnswers(acuity: string): LowVisionAnswers {
  switch (acuity.trim().toUpperCase()) {
    case "CF":
      return { fingers: true, hand: null, light: null };
    case "HM":
      return { fingers: false, hand: true, light: null };
    case "LP":
      return { fingers: false, hand: false, light: true };
    case "NLP":
      return { fingers: false, hand: false, light: false };
    default:
      return { ...BLANK_LOW_VISION };
  }
}

/** These chart readings require all three additional independent checks. */
export const LOW_VISION_SNELLEN_PATTERN = "^6/(60|120)([+-][0-9]{1,2})?$";
export function needsLowVisionChecks(value: string): boolean {
  return new RegExp(LOW_VISION_SNELLEN_PATTERN, "i").test(value.trim());
}
