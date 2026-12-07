/**
 * Guided visual acuity test: a small state machine that walks the tester
 * through both eyes (right first) and produces values the eyesight form
 * accepts — chart lines such as "6/9-2", the low-vision codes CF / HM / LP /
 * NLP, and "NI" for a pinhole that does not help.
 *
 * Pure functions only; `components/vision/SnellenGuide` renders the current step.
 * `guideAdvance` moves through the test; `guideSessionAdvance` wraps it with
 * what the dialog adds (Back, Start over, the picked chart line and its
 * fine-tuning) as one machine, `guideSessionMachine`.
 */

import { defineMachine } from "@/lib/machines/machine";

export type GuideEye = "right" | "left";

export interface ChartLine {
  /** Snellen denominator: the line is recorded as `6/<denominator>`. */
  denominator: number;
  /** Symbols drawn on the line. Printed charts differ; this drives the picture and the +/- limits. */
  letters: number;
}

/** Lines of the 6 m tumbling-E chart, largest first. */
export const CHART_LINES: readonly ChartLine[] = [
  { denominator: 120, letters: 1 },
  { denominator: 60, letters: 1 },
  { denominator: 36, letters: 2 },
  { denominator: 24, letters: 3 },
  { denominator: 18, letters: 4 },
  { denominator: 12, letters: 5 },
  { denominator: 9, letters: 6 },
  { denominator: 6, letters: 7 },
];

/** Pinhole is checked when the eye reads worse than this line. */
export const PINHOLE_THRESHOLD = "6/12";

export type GuideStep =
  | { kind: "setup" }
  | { kind: "acuity"; eye: GuideEye }
  /** Low-vision ladder, entered when the top line cannot be read. */
  | { kind: "fingers"; eye: GuideEye }
  | { kind: "hand"; eye: GuideEye }
  | { kind: "light"; eye: GuideEye }
  | { kind: "pinhole"; eye: GuideEye }
  | { kind: "review" };

export interface GuideResults {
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
  /** A chart reading for the current acuity or pinhole step, e.g. "6/9-1". */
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
 * next line (`plus`). More than half a line read counts as that line with
 * misses; half or less counts as extras on the line above — so the two never overlap.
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
    minus: Math.min(2, Math.ceil(line.letters / 2) - 1),
    plus: next ? Math.min(3, Math.floor(next.letters / 2)) : 0,
  };
}

/** Whether a pinhole check is worth doing for this unaided reading. */
export function needsPinhole(acuity: string): boolean {
  const rank = acuityRank(acuity);
  // Below hand movement a pinhole cannot help, and the patient cannot use the chart.
  return (
    rank !== null &&
    rank < acuityRank(PINHOLE_THRESHOLD)! &&
    rank >= LOW_VISION_RANK.CF!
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
          step: afterAcuity(eye, value),
          results: {
            ...results,
            [acuityKey(eye)]: value,
            [pinholeKey(eye)]: "",
          },
        };
      }
      if (event.type === "cannotRead")
        return {
          step: { kind: "fingers", eye },
          results: { ...results, [acuityKey(eye)]: "", [pinholeKey(eye)]: "" },
        };
      if (event.type === "skip")
        return {
          step: afterEye(eye),
          results: { ...results, [acuityKey(eye)]: "", [pinholeKey(eye)]: "" },
        };
      return state;
    }

    case "fingers":
      if (event.type !== "answer") return state;
      return event.yes
        ? set(acuityKey(step.eye), "CF", afterAcuity(step.eye, "CF"))
        : { step: { kind: "hand", eye: step.eye }, results };

    case "hand":
      if (event.type !== "answer") return state;
      return event.yes
        ? set(acuityKey(step.eye), "HM", afterEye(step.eye))
        : { step: { kind: "light", eye: step.eye }, results };

    case "light":
      if (event.type !== "answer") return state;
      return set(
        acuityKey(step.eye),
        event.yes ? "LP" : "NLP",
        afterEye(step.eye),
      );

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

/**
 * The guide as the dialog runs it: the test state, the states before it (for
 * Back), and the chart line picked on the current acuity or pinhole step
 * with its fine-tuning, which is only recorded when the step is confirmed.
 */
export interface GuideSession {
  guide: GuideState;
  history: readonly GuideState[];
  /** Denominator of the picked chart line; `null` until one is tapped. */
  pickedLine: number | null;
  /** Symbols missed (-) or read on the next line (+) for `pickedLine`. */
  modifier: number;
}

export type GuideSessionEvent =
  | GuideEvent
  /** Return to the previous step, as it was. */
  | { type: "back" }
  /** Start over from setup, forgetting every reading. */
  | { type: "restart" }
  /** Tap a chart line on an acuity or pinhole step. */
  | { type: "pick"; denominator: number }
  /** Fine-tune the picked line within `modifierLimits`. */
  | { type: "adjust"; modifier: number };

export const GUIDE_SESSION_START: GuideSession = {
  guide: GUIDE_START,
  history: [],
  pickedLine: null,
  modifier: 0,
};

const onChartStep = (step: GuideStep) =>
  step.kind === "acuity" || step.kind === "pinhole";

/** Every step starts with nothing picked. */
const showStep = (guide: GuideState, history: readonly GuideState[]) => ({
  guide,
  history,
  pickedLine: null,
  modifier: 0,
});

/**
 * Moves the session. Like `guideAdvance`, an event that does not apply
 * returns the same session object.
 */
export function guideSessionAdvance(
  session: GuideSession,
  event: GuideSessionEvent,
): GuideSession {
  switch (event.type) {
    case "back": {
      const previous = session.history.at(-1);
      return previous
        ? showStep(previous, session.history.slice(0, -1))
        : session;
    }
    case "restart":
      return session.guide === GUIDE_START && session.history.length === 0
        ? session
        : GUIDE_SESSION_START;
    case "pick": {
      const known = CHART_LINES.some(
        (line) => line.denominator === event.denominator,
      );
      if (!known || !onChartStep(session.guide.step)) return session;
      if (session.pickedLine === event.denominator && session.modifier === 0)
        return session;
      return { ...session, pickedLine: event.denominator, modifier: 0 };
    }
    case "adjust": {
      if (session.pickedLine === null || event.modifier === session.modifier)
        return session;
      const { minus, plus } = modifierLimits(session.pickedLine);
      if (event.modifier < -minus || event.modifier > plus) return session;
      return { ...session, modifier: event.modifier };
    }
    default: {
      const next = guideAdvance(session.guide, event);
      if (next === session.guide) return session;
      return showStep(next, [...session.history, session.guide]);
    }
  }
}

export const guideSessionMachine = defineMachine<
  GuideSession,
  GuideSessionEvent
>({
  initial: GUIDE_SESSION_START,
  transition: guideSessionAdvance,
});

/** The reading the picked line and its fine-tuning describe, e.g. "6/9-1". */
export function pickedReading(session: GuideSession): string {
  return session.pickedLine === null
    ? ""
    : formatReading(session.pickedLine, session.modifier);
}
