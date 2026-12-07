import type { CreateEyesightInput } from "@/server/routers/eyesight_router";
import type { EyesightFormValues } from "@/types/eyesight";

/** The router payload without `visitId`, which callers add. */
export type EyesightPayload = Omit<CreateEyesightInput, "visitId">;

/**
 * Blank fields are sent as `undefined`, so they are omitted rather than
 * cleared (unlike vitals, which sends `null`).
 */
export function toEyesightPayload(data: EyesightFormValues): EyesightPayload {
  return {
    leftEyeDegree: data.leftEyeDegree || undefined,
    rightEyeDegree: data.rightEyeDegree || undefined,
    leftEyePinhole: data.leftEyePinhole || undefined,
    rightEyePinhole: data.rightEyePinhole || undefined,
    leftAstigmatism: data.leftAstigmatism || undefined,
    rightAstigmatism: data.rightAstigmatism || undefined,
    leftPrescribedGlassesDegree: data.leftPrescribedGlassesDegree || undefined,
    rightPrescribedGlassesDegree:
      data.rightPrescribedGlassesDegree || undefined,
    comments: data.comments || undefined,
  };
}
