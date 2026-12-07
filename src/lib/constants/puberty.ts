import type { z } from "zod";
import type { Gender } from "@/lib/constants/patients";

export type PubertyFlag = "voiceChange" | "pubarche" | "menarche" | "thelarche";
export type PubertyAgeField = `${PubertyFlag}Age`;

export type PubertyItem = {
  flag: PubertyFlag;
  age: PubertyAgeField;
  label: string;
  ageLabel: string;
};

/** Puberty milestones screened during registration, by gender. */
export const PUBERTY_ITEMS_BY_GENDER: Record<Gender, readonly PubertyItem[]> = {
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

export const ALL_PUBERTY_ITEMS: readonly PubertyItem[] = Object.values(
  PUBERTY_ITEMS_BY_GENDER,
).flat();

export const PUBERTY_FIELDS_BY_GENDER: Record<Gender, readonly PubertyFlag[]> =
  {
    male: PUBERTY_ITEMS_BY_GENDER.male.map(({ flag }) => flag),
    female: PUBERTY_ITEMS_BY_GENDER.female.map(({ flag }) => flag),
  };

export type PubertyPayload = Partial<
  Record<PubertyFlag, boolean> & Record<PubertyAgeField, number>
>;

/** Milestones recorded in vitals but not screened at registration. */
export const VITALS_ONLY_PUBERTY_ITEMS = [
  {
    flag: "testicularGrowth",
    age: "testicularGrowthAge",
    label: "Testicular Growth",
    ageLabel: "Testicular Growth Age",
  },
] as const;

/** Every flag/age pair validated when a vitals puberty record is written. */
export const PUBERTY_AGE_PAIRS = [
  ...ALL_PUBERTY_ITEMS.map(({ flag, age }) => ({ flag, age })),
  ...VITALS_ONLY_PUBERTY_ITEMS.map(({ flag, age }) => ({ flag, age })),
] as const;

/** Milestones that may be recorded per gender, vitals-only ones included. */
export const VITAL_PUBERTY_FLAGS_BY_GENDER: Record<Gender, readonly string[]> =
  {
    male: [
      ...PUBERTY_FIELDS_BY_GENDER.male,
      ...VITALS_ONLY_PUBERTY_ITEMS.map(({ flag }) => flag),
    ],
    female: [...PUBERTY_FIELDS_BY_GENDER.female],
  };

type PubertyRefineOptions = {
  /** Patient gender; anything but "male"/"female" skips gender scoping. */
  gender?: unknown;
  /**
   * How an age is paired with its milestone flag:
   * - `requiresTrue` (registration): an age is only valid when its flag is true.
   * - `rejectsFalse` (partial updates): an age is invalid only when its flag is
   *   explicitly false; an omitted flag is left to another partial update.
   */
  ageRule?: "requiresTrue" | "rejectsFalse";
  /** Flag/age pairs to check; defaults to every milestone. */
  pairs?: readonly { flag: string; age: string }[];
};

/** Checks each age against its milestone flag and the patient's gender. */
export function refinePubertyAges(
  data: Record<string, unknown>,
  ctx: z.RefinementCtx,
  {
    gender,
    ageRule = "rejectsFalse",
    pairs = PUBERTY_AGE_PAIRS,
  }: PubertyRefineOptions = {},
) {
  for (const { flag, age } of pairs) {
    const ageValue = data[age];
    if (ageValue === undefined) continue;

    const flagValue = data[flag];
    if (ageRule === "requiresTrue" && flagValue !== true) {
      ctx.addIssue({
        code: "custom",
        message: `${age} requires ${flag} to be true`,
        path: [age],
      });
    } else if (ageRule === "rejectsFalse" && flagValue === false) {
      ctx.addIssue({
        code: "custom",
        message: `${age} must not be set when ${flag} is false`,
        path: [age],
      });
    }
  }

  if (gender !== "male" && gender !== "female") return;
  const allowed = VITAL_PUBERTY_FLAGS_BY_GENDER[gender];
  for (const { flag } of pairs) {
    if (!allowed.includes(flag) && data[flag] !== undefined) {
      ctx.addIssue({
        code: "custom",
        message: `${flag} is not screened for ${gender} patients`,
        path: [flag],
      });
    }
  }
}
