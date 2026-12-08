import type { LowVisionResults } from "@/lib/utils/lowVision";

export type EyesightFormValues = {
  lowVisionResults?: LowVisionResults | null;
  rightEyeDegreeAfterGlasses?: string | null;
  leftEyeDegreeAfterGlasses?: string | null;

  leftEyeDegree?: string | null;
  rightEyeDegree?: string | null;
  leftEyePinhole?: string | null;
  rightEyePinhole?: string | null;
  leftAstigmatism?: string | null;
  rightAstigmatism?: string | null;
  leftPrescribedGlassesDegree?: string | null;
  rightPrescribedGlassesDegree?: string | null;
  comments?: string | null;
};

/** Blank values for a visit without a saved eyesight record. */
export const BLANK_EYESIGHT: EyesightFormValues = {
  lowVisionResults: {},
  rightEyeDegreeAfterGlasses: "",
  leftEyeDegreeAfterGlasses: "",

  leftEyeDegree: "",
  rightEyeDegree: "",
  leftEyePinhole: "",
  rightEyePinhole: "",
  leftAstigmatism: "",
  rightAstigmatism: "",
  leftPrescribedGlassesDegree: "",
  rightPrescribedGlassesDegree: "",
  comments: "",
};
