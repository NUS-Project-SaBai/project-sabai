import {
  blankVitalsFormValues,
  toVitalsPayload,
} from "@/lib/mappers/vitals.mapper";

describe("blankVitalsFormValues", () => {
  it("returns every vitals field as unanswered", () => {
    const values = blankVitalsFormValues();

    expect(Object.keys(values)).toHaveLength(13);
    expect(Object.values(values).every((value) => value === null)).toBe(true);
  });
});

describe("toVitalsPayload", () => {
  it("keeps parsed values, including an explicit 0", () => {
    const payload = toVitalsPayload({
      height: "170",
      heartRate: 0,
      diabetesMellitus: false,
      urineTest: "Clear",
      others: "Note",
    });

    expect(payload).toMatchObject({
      height: "170",
      heartRate: 0,
      diabetesMellitus: false,
      urineTest: "Clear",
      others: "Note",
    });
  });

  it("sends every cleared field as an explicit null, never undefined", () => {
    const payload = toVitalsPayload({ urineTest: "", others: "" });

    expect(payload).toStrictEqual({
      height: null,
      weight: null,
      temperature: null,
      systolic: null,
      diastolic: null,
      heartRate: null,
      hemocueCount: null,
      diabetesMellitus: null,
      urineTest: null,
      bloodGlucoseNonFasting: null,
      bloodGlucoseFasting: null,
      hba1c: null,
      others: null,
    });
  });
});
