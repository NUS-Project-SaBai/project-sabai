import { toEyesightPayload } from "@/lib/mappers/eyesight.mapper";

describe("toEyesightPayload", () => {
  it("keeps provided values", () => {
    const payload = toEyesightPayload({
      leftEyeDegree: "6/6",
      rightEyePinhole: "NI",
      comments: "stable",
    });

    expect(payload).toMatchObject({
      leftEyeDegree: "6/6",
      rightEyePinhole: "NI",
      comments: "stable",
    });
  });

  it("omits blank fields with undefined instead of null", () => {
    const payload = toEyesightPayload({
      leftEyeDegree: "",
      rightEyeDegree: null,
      comments: "",
    });

    expect(payload.leftEyeDegree).toBeUndefined();
    expect(payload.rightEyeDegree).toBeUndefined();
    expect(payload.comments).toBeUndefined();
    expect(Object.values(payload).every((value) => value === undefined)).toBe(
      true,
    );
  });

  it("does not include the visit id (callers add it)", () => {
    expect(toEyesightPayload({})).not.toHaveProperty("visitId");
  });
});

test("keeps corrected acuity separate, supports clearing, and omits untouched corrected scores", () => {
  expect(
    toEyesightPayload({
      rightEyeDegree: "6/60",
      rightEyeDegreeAfterGlasses: " 6/9 ",
      leftEyeDegreeAfterGlasses: "",
    }),
  ).toMatchObject({
    rightEyeDegree: "6/60",
    rightEyeDegreeAfterGlasses: "6/9",
    leftEyeDegreeAfterGlasses: null,
  });
  expect(toEyesightPayload({}).rightEyeDegreeAfterGlasses).toBeUndefined();
  expect(
    toEyesightPayload({ leftEyeDegreeAfterGlasses: null })
      .leftEyeDegreeAfterGlasses,
  ).toBeNull();
});

test("sends explicit blank pinholes so reassessment clears old HM/NLP findings", () => {
  expect(
    toEyesightPayload({
      rightEyeDegree: "6/6",
      rightEyePinhole: "",
      leftEyeDegree: "CF",
      leftEyePinhole: "",
    }),
  ).toMatchObject({
    rightEyeDegree: "6/6",
    rightEyePinhole: "",
    leftEyeDegree: "CF",
    leftEyePinhole: "",
  });
  expect(toEyesightPayload({}).rightEyePinhole).toBeUndefined();
});

