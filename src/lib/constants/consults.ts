import type { DropdownOption } from "@/components/form/app-form";

export const CONSULT_EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Diagnosis categories, shared by the dropdown and server validation. */
export const DIAGNOSIS_CATEGORIES = [
  "Cardiovascular",
  "Dermatology",
  "Ear Nose Throat",
  "Endocrine",
  "Eye",
  "Gastrointestinal",
  "Haematology",
  "Infectious Diseases",
  "Renal & Genitourinary",
  "Respiratory",
  "Musculoskeletal",
  "Neurology",
  "Obstetrics & Gynaecology",
  "Oral Health",
  "Others",
] as const;

export type DiagnosisCategory = (typeof DIAGNOSIS_CATEGORIES)[number];

export const DIAGNOSIS_CATEGORY_OPTIONS: DropdownOption[] =
  DIAGNOSIS_CATEGORIES.map((category) => ({
    label: category,
    value: category,
  }));
