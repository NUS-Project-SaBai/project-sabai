import { z } from "zod";
import { dateOfBirthSchema } from "@/lib/validation/patients";

export { dateOfBirthSchema };

/** The date-of-birth string coerced to a Date for the router. */
export const dateOfBirthInput = dateOfBirthSchema.pipe(z.coerce.date());
