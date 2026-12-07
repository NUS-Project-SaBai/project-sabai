import { GENDER_VALUES, type Gender } from "@/lib/constants/patients";
import { capitalise } from "@/lib/utils/string";

export type { Gender };

export const genderDropdown = GENDER_VALUES.map((gender) => ({
  label: capitalise(gender),
  value: gender,
}));
