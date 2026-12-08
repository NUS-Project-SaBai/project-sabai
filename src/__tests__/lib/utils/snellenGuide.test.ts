import { pinholeSchema, visualAcuitySchema } from "@/lib/validation/eyesight";
import {
  acuityRank,
  CHART_LINES,
  formatReading,
  GUIDE_START,
  guideAdvance,
  modifierLimits,
  needsPinhole,
  pinholeResult,
  type GuideEvent,
} from "@/lib/utils/snellenGuide";

const run = (...events: GuideEvent[]) =>
  events.reduce(guideAdvance, GUIDE_START);

describe("readings", () => {
  it("formats lines with letters under and over", () => {
    expect(formatReading(9)).toBe("6/9");
    expect(formatReading(9, -2)).toBe("6/9-2");
    expect(formatReading(12, -1)).toBe("6/12-1");
    expect(formatReading(12, 1)).toBe("6/12+1");
  });

  it("orders readings from best to worst", () => {
    const ordered = [
      "6/6",
      "6/9+2",
      "6/9",
      "6/9-2",
      "6/9-3",
      "6/12",
      "6/120",
      "CF",
      "HM",
      "LP",
      "NLP",
    ];
    const ranks = ordered.map((v) => acuityRank(v)!);
    expect([...ranks].sort((a, b) => b - a)).toEqual(ranks);
    expect(acuityRank("NI")).toBeNull();
  });

  it("only offers readings the form accepts", () => {
    for (const { denominator } of CHART_LINES) {
      const { minus, plus } = modifierLimits(denominator);
      for (let m = -minus; m <= plus; m++) {
        expect(
          visualAcuitySchema.safeParse(formatReading(denominator, m)).success,
        ).toBe(true);
        expect(
          pinholeSchema.safeParse(formatReading(denominator, m)).success,
        ).toBe(true);
      }
    }
  });

  it("limits misses and next-line extras from the half-line pass rule", () => {
    // Pass (≥ half) → 6/n-i (just passing is −⌊n/2⌋); fail (≤ half on next) → 6/n+i.
    expect(modifierLimits(120)).toEqual({ minus: 0, plus: 1 });
    expect(modifierLimits(60)).toEqual({ minus: 1, plus: 2 });
    expect(modifierLimits(36)).toEqual({ minus: 2, plus: 2 });
    expect(modifierLimits(24)).toEqual({ minus: 2, plus: 2 });
    expect(modifierLimits(15)).toEqual({ minus: 2, plus: 2 });
    expect(modifierLimits(9)).toEqual({ minus: 3, plus: 3 });
    expect(modifierLimits(7.5)).toEqual({ minus: 4, plus: 3 });
    expect(modifierLimits(6)).toEqual({ minus: 3, plus: 0 });
  });

  it("formats just-passing readings such as 6/9-3 and 6/7.5-4", () => {
    expect(formatReading(9, -3)).toBe("6/9-3");
    expect(formatReading(6, -3)).toBe("6/6-3");
    expect(formatReading(7.5, -4)).toBe("6/7.5-4");
    expect(visualAcuitySchema.safeParse("6/9-3").success).toBe(true);
    expect(visualAcuitySchema.safeParse("6/7.5-4").success).toBe(true);
  });

  it("asks for a pinhole only when it can help", () => {
    expect(needsPinhole("6/6")).toBe(false);
    expect(needsPinhole("6/12")).toBe(false);
    expect(needsPinhole("6/12-1")).toBe(true);
    expect(needsPinhole("6/60")).toBe(true);
    expect(needsPinhole("CF")).toBe(false);
    expect(needsPinhole("HM")).toBe(false);
    expect(needsPinhole("NLP")).toBe(false);
  });

  it("records a pinhole reading that is no better as NI", () => {
    expect(pinholeResult("6/24", "6/12")).toBe("6/12");
    expect(pinholeResult("6/24", "6/24")).toBe("NI");
    expect(pinholeResult("6/24", "6/36")).toBe("NI");
    expect(pinholeResult("CF", "6/60")).toBe("6/60");
  });
});

describe("guide state machine", () => {
  it("goes right eye then left eye then review when both read well", () => {
    let state = run({ type: "start" });
    expect(state.step).toEqual({ kind: "acuity", eye: "right" });
    state = guideAdvance(state, { type: "read", value: "6/6" });
    expect(state.step).toEqual({ kind: "acuity", eye: "left" });
    state = guideAdvance(state, { type: "read", value: "6/9-1" });
    expect(state.step).toEqual({ kind: "review" });
    expect(state.results).toEqual({
      lowVision: { right: null, left: null },
      rightEyeDegree: "6/6",
      leftEyeDegree: "6/9-1",
      rightEyePinhole: "",
      leftEyePinhole: "",
    });
  });

  it("checks pinhole for an eye worse than 6/12", () => {
    let state = run({ type: "start" }, { type: "read", value: "6/24" });
    expect(state.step).toEqual({ kind: "pinhole", eye: "right" });
    state = guideAdvance(state, { type: "read", value: "6/9" });
    expect(state.step).toEqual({ kind: "acuity", eye: "left" });
    expect(state.results.rightEyePinhole).toBe("6/9");
  });

  it("records NI from the button or from a reading that is no better", () => {
    const before = run({ type: "start" }, { type: "read", value: "6/24" });
    expect(
      guideAdvance(before, { type: "noImprovement" }).results.rightEyePinhole,
    ).toBe("NI");
    expect(
      guideAdvance(before, { type: "read", value: "6/36" }).results
        .rightEyePinhole,
    ).toBe("NI");
    expect(guideAdvance(before, { type: "skip" }).results.rightEyePinhole).toBe(
      "",
    );
  });

  it.each([
    [true, true, true, "CF"],
    [true, true, false, "CF"],
    [true, false, true, "CF"],
    [true, false, false, "CF"],
    [false, true, true, "HM"],
    [false, true, false, "HM"],
    [false, false, true, "LP"],
    [false, false, false, "NLP"],
  ] as const)(
    "records CF=%s HM=%s LP=%s independently for both eyes",
    (fingers, hand, light, code) => {
      let state = run({ type: "start" });
      for (const eye of ["right", "left"] as const) {
        state = guideAdvance(state, { type: "cannotRead" });
        state = guideAdvance(state, { type: "answer", yes: fingers });
        expect(state.step).toEqual({ kind: "hand", eye });
        state = guideAdvance(state, { type: "answer", yes: hand });
        expect(state.step).toEqual({ kind: "light", eye });
        state = guideAdvance(state, { type: "answer", yes: light });
        expect(state.results[`${eye}EyeDegree`]).toBe(code);
        expect(state.results.lowVision?.[eye]).toEqual({
          fingers,
          hand,
          light,
        });
      }
      expect(state.step).toEqual({ kind: "review" });
    },
  );

  it.each(["6/60", "6/120", "6/60+1", "6/60-1", "6/120+1", "6/120-1"])(
    "requires all checks for %s in each eye while preserving the chart reading",
    (reading) => {
      let state = run({ type: "start" });
      for (const eye of ["right", "left"] as const) {
        state = guideAdvance(state, { type: "read", value: reading });
        expect(state.step).toEqual({ kind: "fingers", eye });
        state = guideAdvance(state, { type: "answer", yes: true });
        expect(state.step).toEqual({ kind: "hand", eye });
        state = guideAdvance(state, { type: "answer", yes: true });
        expect(state.step).toEqual({ kind: "light", eye });
        state = guideAdvance(state, { type: "answer", yes: false });
        expect(state.results[`${eye}EyeDegree`]).toBe(reading);
        expect(state.results.lowVision?.[eye]).toEqual({
          fingers: true,
          hand: true,
          light: false,
        });
        expect(state.step).toEqual({ kind: "pinhole", eye });
        state = guideAdvance(state, { type: "skip" });
      }
      expect(state.step).toEqual({ kind: "review" });
    },
  );

  it("leaves a skipped eye blank", () => {
    const state = run(
      { type: "start" },
      { type: "skip" },
      { type: "read", value: "6/6" },
    );
    expect(state.step).toEqual({ kind: "review" });
    expect(state.results.rightEyeDegree).toBe("");
    expect(state.results.leftEyeDegree).toBe("6/6");
  });

  it("ignores events that do not belong to the step", () => {
    expect(guideAdvance(GUIDE_START, { type: "read", value: "6/6" })).toBe(
      GUIDE_START,
    );
    const acuity = run({ type: "start" });
    expect(guideAdvance(acuity, { type: "read", value: "banana" })).toBe(
      acuity,
    );
    expect(guideAdvance(acuity, { type: "answer", yes: true })).toBe(acuity);
  });
});
