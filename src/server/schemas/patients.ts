import { z } from "zod";
import { dateOfBirthSchema } from "@/lib/validation/patients";

/**
 * Request-shape inputs for `patientsRouter`. The demographics form schema and
 * its date-of-birth primitives live in `@/lib/validation/patients` so the
 * client and server share one definition; this module only adds the
 * request-specific coercion (a DOB string to a Date).
 */

export { dateOfBirthSchema };

export const dateOfBirthInput = dateOfBirthSchema.pipe(z.coerce.date());
