import { pinholeSchema, visualAcuitySchema } from "@/lib/validation/eyesight";
import {
  acuityRank,
  CHART_LINES,
  formatReading,
  GUIDE_SESSION_START,
  GUIDE_START,
  guideAdvance,
  guideSessionAdvance,
  pickedReading,
  type GuideSessionEvent,
  modifierLimits,
  needsPinhole,
  pinholeResult,
  type GuideEvent,
} from "@/lib/utils/snellenGuide";

const run = (...events: GuideEvent[]) =>
  events.reduce(guideAdvance, GUIDE_START);

describe("readings", () => {
  it("formats lines with letters over and under", () => {
    expect(formatReading(9)).toBe("6/9");
    expect(formatReading(9, -2)).toBe("6/9-2");
    expect(formatReading(12, 1)).toBe("6/12+1");
  });

  it("orders readings from best to worst", () => {
    const ordered = [
      "6/6",
      "6/9+2",
      "6/9",
      "6/9-2",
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

  it("has no extra letters past the last line and no misses on a one-letter line", () => {
    expect(modifierLimits(6).plus).toBe(0);
    expect(modifierLimits(120)).toEqual({ minus: 0, plus: 0 });
  });

  it("asks for a pinhole only when it can help", () => {
    expect(needsPinhole("6/6")).toBe(false);
    expect(needsPinhole("6/12")).toBe(false);
    expect(needsPinhole("6/12-1")).toBe(true);
    expect(needsPinhole("6/60")).toBe(true);
    expect(needsPinhole("CF")).toBe(true);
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

  it("walks the low-vision ladder", () => {
    const blind = run({ type: "start" }, { type: "cannotRead" });
    expect(blind.step).toEqual({ kind: "fingers", eye: "right" });

    const cf = guideAdvance(blind, { type: "answer", yes: true });
    expect(cf.results.rightEyeDegree).toBe("CF");
    expect(cf.step).toEqual({ kind: "pinhole", eye: "right" });

    const hand = guideAdvance(blind, { type: "answer", yes: false });
    expect(hand.step).toEqual({ kind: "hand", eye: "right" });
    const hm = guideAdvance(hand, { type: "answer", yes: true });
    expect(hm.results.rightEyeDegree).toBe("HM");
    expect(hm.step).toEqual({ kind: "acuity", eye: "left" });

    const light = guideAdvance(hand, { type: "answer", yes: false });
    expect(light.step).toEqual({ kind: "light", eye: "right" });
    expect(
      guideAdvance(light, { type: "answer", yes: true }).results.rightEyeDegree,
    ).toBe("LP");
    expect(
      guideAdvance(light, { type: "answer", yes: false }).results
        .rightEyeDegree,
    ).toBe("NLP");
  });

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

describe("guide session (the dialog's machine)", () => {
  const session = (...events: GuideSessionEvent[]) =>
    events.reduce(guideSessionAdvance, GUIDE_SESSION_START);

  it("picks a chart line and fine-tunes it within its limits", () => {
    const picked = session(
      { type: "start" },
      { type: "pick", denominator: 9 },
      { type: "adjust", modifier: -2 },
    );
    expect(pickedReading(picked)).toBe("6/9-2");
    // 6/9 has 6 symbols: at most 2 missed, and the next line has 7: +3.
    expect(guideSessionAdvance(picked, { type: "adjust", modifier: -3 })).toBe(
      picked,
    );
    expect(
      pickedReading(
        guideSessionAdvance(picked, { type: "adjust", modifier: 3 }),
      ),
    ).toBe("6/9+3");
    // Picking another line starts its fine-tuning again.
    expect(
      pickedReading(
        guideSessionAdvance(picked, { type: "pick", denominator: 12 }),
      ),
    ).toBe("6/12");
  });

  it("clears the pick on every new step and goes back to the step as it was", () => {
    const left = session(
      { type: "start" },
      { type: "pick", denominator: 6 },
      { type: "read", value: "6/6" },
    );
    expect(left.guide.step).toEqual({ kind: "acuity", eye: "left" });
    expect(left.pickedLine).toBeNull();

    const back = guideSessionAdvance(left, { type: "back" });
    expect(back.guide.step).toEqual({ kind: "acuity", eye: "right" });
    expect(back.history).toHaveLength(1);
    expect(guideSessionAdvance(GUIDE_SESSION_START, { type: "back" })).toBe(
      GUIDE_SESSION_START,
    );
  });

  it("starts over from setup", () => {
    const review = session(
      { type: "start" },
      { type: "read", value: "6/6" },
      { type: "read", value: "6/6" },
    );
    expect(review.guide.step).toEqual({ kind: "review" });
    expect(guideSessionAdvance(review, { type: "restart" })).toBe(
      GUIDE_SESSION_START,
    );
    expect(guideSessionAdvance(GUIDE_SESSION_START, { type: "restart" })).toBe(
      GUIDE_SESSION_START,
    );
  });

  it("ignores picks off the chart steps and unknown lines", () => {
    expect(
      guideSessionAdvance(GUIDE_SESSION_START, {
        type: "pick",
        denominator: 9,
      }),
    ).toBe(GUIDE_SESSION_START);
    const acuity = session({ type: "start" });
    expect(guideSessionAdvance(acuity, { type: "pick", denominator: 7 })).toBe(
      acuity,
    );
    expect(guideSessionAdvance(acuity, { type: "adjust", modifier: 1 })).toBe(
      acuity,
    );
    expect(guideSessionAdvance(acuity, { type: "read", value: "banana" })).toBe(
      acuity,
    );
  });
});
