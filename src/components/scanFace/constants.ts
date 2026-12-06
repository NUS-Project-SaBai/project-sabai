import type { DropdownOption } from "@/components/interactive/RHF/RHFDropdown";
import type { Gender } from "@/types/patient";

export const PEDIATRIC_AGE_THRESHOLD = 18;

export const SCOLIOSIS_OPTIONS: DropdownOption[] = [
  { label: "Normal", value: "normal" },
  { label: "Abnormal", value: "abnormal" },
];

export type PubertyFlag =
  "voiceChange" | "pubarche" | "testicularGrowth" | "menarche" | "thelarche";
export type PubertyAgeField = `${PubertyFlag}Age`;

export type PubertyItem = {
  flag: PubertyFlag;
  age: PubertyAgeField;
  label: string;
  ageLabel: string;
};

/**
 * Puberty milestones screened during registration, split by gender.
 * Male: voice change, pubic hair growth (pubarche), testicular growth.
 * Female: menarche, thelarche.
 */
export const PUBERTY_ITEMS_BY_GENDER: Record<Gender, PubertyItem[]> = {
  male: [
    {
      flag: "voiceChange",
      age: "voiceChangeAge",
      label: "Voice Change",
      ageLabel: "Voice Change Age",
    },
    {
      flag: "pubarche",
      age: "pubarcheAge",
      label: "Pubarche (Pubic Hair Growth)",
      ageLabel: "Pubarche Age",
    },
    {
      flag: "testicularGrowth",
      age: "testicularGrowthAge",
      label: "Testicular Growth",
      ageLabel: "Testicular Growth Age",
    },
  ],
  female: [
    {
      flag: "menarche",
      age: "menarcheAge",
      label: "Menarche",
      ageLabel: "Menarche Age",
    },
    {
      flag: "thelarche",
      age: "thelarcheAge",
      label: "Thelarche (Breast Development)",
      ageLabel: "Thelarche Age",
    },
  ],
};

export type PubertyPayload = Partial<
  Record<PubertyFlag, boolean> & Record<PubertyAgeField, number>
>;

export const ALL_PUBERTY_ITEMS: PubertyItem[] = Object.values(
  PUBERTY_ITEMS_BY_GENDER,
).flat();
