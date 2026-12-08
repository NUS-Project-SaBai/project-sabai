import type { CreateEyesightInput } from "@/server/routers/eyesight_router";
import type { EyesightFormValues } from "@/types/eyesight";

/**
 * Maps between the eyesight form and the payload accepted by
 * `eyesightRouter`. Pure shape conversion only: validation and normalisation
 * belong to the server schemas.
 */

/** The router payload fields; callers add `visitId` for create/update. */
export type EyesightPayload = Omit<CreateEyesightInput, "visitId">;

/**
 * After-glasses fields use null to clear a score; omitted values stay unchanged.
 * Empty pinhole readings clear old results.
 * The remaining eyesight fields send a blank field as
 * `undefined` (`|| undefined`), so a cleared field is omitted from the request
 * rather than explicitly set to NULL. This divergence is intentional and
 * mirrors the router/column behaviour this form has always used.
 *
 * The visit id is not part of the form; callers add it to the payload.
 */
export function toEyesightPayload(data: EyesightFormValues): EyesightPayload {
  return {
    lowVisionResults: data.lowVisionResults ?? undefined,
    rightEyeDegreeAfterGlasses:
      data.rightEyeDegreeAfterGlasses === undefined
        ? undefined
        : data.rightEyeDegreeAfterGlasses?.trim() || null,
    leftEyeDegreeAfterGlasses:
      data.leftEyeDegreeAfterGlasses === undefined
        ? undefined
        : data.leftEyeDegreeAfterGlasses?.trim() || null,
    leftEyeDegree: data.leftEyeDegree || undefined,
    rightEyeDegree: data.rightEyeDegree || undefined,
    leftEyePinhole: data.leftEyePinhole ?? undefined,
    rightEyePinhole: data.rightEyePinhole ?? undefined,
    leftAstigmatism: data.leftAstigmatism || undefined,
    rightAstigmatism: data.rightAstigmatism || undefined,
    leftPrescribedGlassesDegree: data.leftPrescribedGlassesDegree || undefined,
    rightPrescribedGlassesDegree:
      data.rightPrescribedGlassesDegree || undefined,
    comments: data.comments || undefined,
  };
}
