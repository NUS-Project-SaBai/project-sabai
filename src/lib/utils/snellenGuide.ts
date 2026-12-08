import {
  BLANK_LOW_VISION,
  lowVisionAcuity,
  needsLowVisionChecks,
  type LowVisionAnswers,
} from "./lowVision";

/**
 * Guided visual acuity test: a small state machine that walks the tester
 * through both eyes (right first) and produces values the eyesight form
 * accepts — chart lines such as "6/9-3" or "6/9+2", the low-vision codes
 * CF / HM / LP / NLP, and "NI" for a pinhole that does not help.
 *
 * Pure functions only; `components/vision/SnellenGuide` renders the current step.
 */

export type GuideEye = "right" | "left";
export type ChartDirection = "up" | "right" | "down" | "left";

export interface ChartLine {
  /** Snellen denominator: the line is recorded as `6/<denominator>`. */
  denominator: number;
  /** E orientations on the clinic's printed chart, from left to right. */
  directions: readonly ChartDirection[];
}

/** Clinic tumbling-E chart lines, largest first, retaining the printed Snellen labels. */
export const CHART_LINES: readonly ChartLine[] = [
  { denominator: 120, directions: ["down"] },
  { denominator: 60, directions: ["left", "right", "down"] },
  { denominator: 36, directions: ["right", "left", "down", "up"] },
  { denominator: 24, directions: ["left", "down", "right", "up", "right"] },
  { denominator: 18, directions: ["down", "right", "left", "down", "left"] },
  { denominator: 15, directions: ["up", "right", "down", "up", "right"] },
  { denominator: 12, directions: ["left", "up", "down", "left", "up"] },
  {
    denominator: 9,
    directions: ["up", "left", "right", "up", "right", "down"],
  },
  {
    denominator: 7.5,
    directions: ["left", "up", "right", "down", "left", "down", "up"],
  },
  {
    denominator: 6,
    directions: ["down", "right", "up", "left", "right", "down", "left"],
  },
];

/** Pinhole is checked when the eye reads worse than this line. */
export const PINHOLE_THRESHOLD = "6/12";

export type GuideStep =
  | { kind: "setup" }
  | { kind: "acuity"; eye: GuideEye }
  /** Independent low-vision checks, entered when the top line cannot be read. */
  | { kind: "fingers"; eye: GuideEye }
  | { kind: "hand"; eye: GuideEye }
  | { kind: "light"; eye: GuideEye }
  | { kind: "pinhole"; eye: GuideEye }
  | { kind: "review" };

export interface GuideResults {
  lowVision?: Partial<Record<GuideEye, LowVisionAnswers | null>>;
  rightEyeDegree: string;
  leftEyeDegree: string;
  rightEyePinhole: string;
  leftEyePinhole: string;
}

export interface GuideState {
  step: GuideStep;
  /** "" = not measured (skipped or not needed). */
  results: GuideResults;
}

export type GuideEvent =
  | { type: "start" }
  /** A chart reading for the current acuity or pinhole step, e.g. "6/9-1" or "6/9+1". */
  | { type: "read"; value: string }
  /** Acuity step: the patient cannot read the largest symbol. */
  | { type: "cannotRead" }
  /** Answer to a low-vision question (fingers / hand movement / light). */
  | { type: "answer"; yes: boolean }
  /** Pinhole step: the patient reads no better through the pinhole. */
  | { type: "noImprovement" }
  /** Leave the current measurement blank and move on. */
  | { type: "skip" };

export const GUIDE_START: GuideState = {
  step: { kind: "setup" },
  results: {
    rightEyeDegree: "",
    leftEyeDegree: "",
    rightEyePinhole: "",
    leftEyePinhole: "",
  },
};

const LOW_VISION_RANK: Record<string, number> = {
  CF: -1e6,
  HM: -2e6,
  LP: -3e6,
  NLP: -4e6,
};

/**
 * Orders readings so that a higher rank is better sight: 6/6 > 6/9+2 > 6/9 >
 * 6/9-2 > 6/12 > ... > CF > HM > LP > NLP. Returns null for anything else.
 */
export function acuityRank(value: string): number | null {
  const text = value.trim().toUpperCase();
  if (text in LOW_VISION_RANK) return LOW_VISION_RANK[text]!;
  const match = /^6\/(\d+(?:\.\d+)?)([+-]\d{1,2})?$/.exec(text);
  if (!match) return null;
  return -Number(match[1]) * 100 + Number(match[2] ?? 0);
}

/** Formats a chart line plus letters over (+) or under (-), e.g. (9, -2) → "6/9-2". */
export function formatReading(denominator: number, modifier = 0): string {
  const suffix =
    modifier > 0 ? `+${modifier}` : modifier < 0 ? `${modifier}` : "";
  return `6/${denominator}${suffix}`;
}

/**
 * How many symbols may be recorded as missed on a line (`minus`) or read on the
 * next line (`plus`). Half or more of a line read is a pass → `6/n-i` (just
 * passing is −⌊n/2⌋, e.g. 6/9-3); half or fewer on the next line is a fail →
 * extras on this line as `6/n+i`. The two never overlap.
 *
 * 6/7.5 is an exception: the clinic records just-passing as −4 even though the
 * drawn line has 7 E's (⌊7/2⌋ would only allow −3).
 */
export function modifierLimits(denominator: number): {
  minus: number;
  plus: number;
} {
  const index = CHART_LINES.findIndex(
    (line) => line.denominator === denominator,
  );
  const line = CHART_LINES[index];
  if (!line) return { minus: 0, plus: 0 };
  const next = CHART_LINES[index + 1];
  return {
    minus: denominator === 7.5 ? 4 : Math.floor(line.directions.length / 2),
    plus: next ? Math.floor(next.directions.length / 2) : 0,
  };
}

/** Chart readings worse than 6/12 get a pinhole check; low-vision codes finish the eye. */
export function needsPinhole(acuity: string): boolean {
  const rank = acuityRank(acuity);
  // The low-vision ladder records CF, HM, LP or NLP directly.
  return (
    rank !== null &&
    rank < acuityRank(PINHOLE_THRESHOLD)! &&
    rank > LOW_VISION_RANK.CF!
  );
}

/** A pinhole reading that is no better than the unaided one is recorded as "NI". */
export function pinholeResult(acuity: string, pinhole: string): string {
  const unaided = acuityRank(acuity);
  const through = acuityRank(pinhole);
  if (through === null) return "";
  return unaided !== null && through <= unaided
    ? "NI"
    : pinhole.trim().toUpperCase();
}

const acuityKey = (eye: GuideEye) => `${eye}EyeDegree` as const;
const pinholeKey = (eye: GuideEye) => `${eye}EyePinhole` as const;

function afterEye(eye: GuideEye): GuideStep {
  return eye === "right" ? { kind: "acuity", eye: "left" } : { kind: "review" };
}

function afterAcuity(eye: GuideEye, value: string): GuideStep {
  return needsPinhole(value) ? { kind: "pinhole", eye } : afterEye(eye);
}

/**
 * Moves the guide forward. Events that do not apply to the current step return
 * the same state, so the caller can compare identity to know whether it moved.
 */
export function guideAdvance(state: GuideState, event: GuideEvent): GuideState {
  const { step, results } = state;
  const set = (
    key: keyof GuideResults,
    value: string,
    next: GuideStep,
  ): GuideState => ({ step: next, results: { ...results, [key]: value } });

  switch (step.kind) {
    case "setup":
      return event.type === "start"
        ? { step: { kind: "acuity", eye: "right" }, results }
        : state;

    case "acuity": {
      const { eye } = step;
      if (event.type === "read") {
        if (acuityRank(event.value) === null) return state;
        const value = event.value.trim().toUpperCase();
        // A fresh reading replaces any pinhole value taken on an earlier pass.
        return {
          step: needsLowVisionChecks(value)
            ? { kind: "fingers", eye }
            : afterAcuity(eye, value),
          results: {
            ...results,
            [acuityKey(eye)]: value,
            [pinholeKey(eye)]: "",
            lowVision: {
              ...results.lowVision,
              [eye]: needsLowVisionChecks(value)
                ? { ...BLANK_LOW_VISION }
                : null,
            },
          },
        };
      }
      if (event.type === "cannotRead")
        return {
          step: { kind: "fingers", eye },
          results: {
            ...results,
            [acuityKey(eye)]: "",
            [pinholeKey(eye)]: "",
            lowVision: { ...results.lowVision, [eye]: { ...BLANK_LOW_VISION } },
          },
        };
      if (event.type === "skip")
        return {
          step: afterEye(eye),
          results: { ...results, [acuityKey(eye)]: "", [pinholeKey(eye)]: "" },
        };
      return state;
    }

    case "fingers":
    case "hand":
    case "light": {
      if (event.type !== "answer") return state;
      const answers = {
        ...BLANK_LOW_VISION,
        ...results.lowVision?.[step.eye],
        [step.kind]: event.yes,
      };
      return {
        step:
          step.kind === "fingers"
            ? { kind: "hand", eye: step.eye }
            : step.kind === "hand"
              ? { kind: "light", eye: step.eye }
              : afterAcuity(step.eye, results[acuityKey(step.eye)]),
        results: {
          ...results,
          [acuityKey(step.eye)]: needsLowVisionChecks(
            results[acuityKey(step.eye)],
          )
            ? results[acuityKey(step.eye)]
            : lowVisionAcuity(answers),
          lowVision: { ...results.lowVision, [step.eye]: answers },
        },
      };
    }

    case "pinhole": {
      const { eye } = step;
      if (event.type === "read") {
        const value = pinholeResult(results[acuityKey(eye)], event.value);
        return value ? set(pinholeKey(eye), value, afterEye(eye)) : state;
      }
      if (event.type === "noImprovement")
        return set(pinholeKey(eye), "NI", afterEye(eye));
      if (event.type === "skip") return set(pinholeKey(eye), "", afterEye(eye));
      return state;
    }

    case "review":
      return state;
  }
}

/** Progress through the guide as a 1-based position out of `total`. */
export function guideProgress(step: GuideStep): {
  position: number;
  total: number;
  label: string;
} {
  const total = 4;
  if (step.kind === "setup") return { position: 1, total, label: "Set up" };
  if (step.kind === "review") return { position: 4, total, label: "Review" };
  return step.eye === "right"
    ? { position: 2, total, label: "Right eye" }
    : { position: 3, total, label: "Left eye" };
}
