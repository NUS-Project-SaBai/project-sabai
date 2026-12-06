import { GENDER_VALUES, type Gender } from "@/lib/constants/patients";
import { capitalise } from "@/lib/utils/string";

export type { Gender };

// Generate form options from the shared constant instead of maintaining a
// second hardcoded list in each patient form.
export const genderDropdown = GENDER_VALUES.map((gender) => ({
  label: capitalise(gender),
  value: gender,
}));
