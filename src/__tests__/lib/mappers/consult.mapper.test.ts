import {
  toConsultFormValues,
  toConsultInput,
  toCreateConsultInput,
  toUpdateConsultInput,
} from "@/lib/mappers/consult.mapper";
import {
  BLANK_CONSULT,
  ConsultFormValues,
  ConsultWithDiagnoses,
} from "@/types/consults";

const savedConsult = (
  overrides: Partial<ConsultWithDiagnoses> = {},
): ConsultWithDiagnoses =>
  ({
    id: 7,
    pastMedicalHistory: "Asthma",
    consultation: null,
    treatmentPlan: "Rest",
    remarks: null,
    diagnoses: [{ details: "Wheeze", category: "Respiratory" }],
    ...overrides,
  }) as ConsultWithDiagnoses;

const formValues: ConsultFormValues = {
  ...BLANK_CONSULT,
  pastMedicalHistory: "Asthma",
  diagnoses: [{ details: "Wheeze", category: "Respiratory" }],
  referredFor: "Acute",
  referralNotes: "urgent",
  orders: [
    {
      activeIngredientId: "1",
      activeIngredientName: "Paracetamol",
      quantity: 1,
      dosageInstructions: "TDS",
    },
  ],
};

describe("toConsultFormValues", () => {
  it("maps null text fields to empty strings", () => {
    const values = toConsultFormValues(savedConsult());
    expect(values.pastMedicalHistory).toBe("Asthma");
    expect(values.consultation).toBe("");
    expect(values.treatmentPlan).toBe("Rest");
    expect(values.remarks).toBe("");
    expect(values.diagnoses).toEqual([
      { details: "Wheeze", category: "Respiratory" },
    ]);
  });

  it("gives a consult without diagnoses one blank diagnosis row", () => {
    expect(
      toConsultFormValues(savedConsult({ diagnoses: [] })).diagnoses,
    ).toEqual([{ details: "", category: "" }]);
  });

  it("resets referral and orders to their blank defaults", () => {
    const values = toConsultFormValues(savedConsult());
    expect(values.referredFor).toBe("Not Referred");
    expect(values.referralNotes).toBe("");
    expect(values.orders).toEqual([]);
  });
});

describe("toConsultInput", () => {
  it("keeps only the consult fields", () => {
    expect(toConsultInput(formValues)).toEqual({
      pastMedicalHistory: "Asthma",
      consultation: "",
      treatmentPlan: "",
      remarks: "",
      diagnoses: [{ details: "Wheeze", category: "Respiratory" }],
    });
  });
});

describe("toCreateConsultInput", () => {
  it("maps the consult, visit, referral and orders into the create payload", () => {
    expect(toCreateConsultInput(formValues, 42)).toEqual({
      visitId: 42,
      pastMedicalHistory: "Asthma",
      consultation: "",
      treatmentPlan: "",
      remarks: "",
      diagnoses: [{ details: "Wheeze", category: "Respiratory" }],
      referral: { referredFor: "Acute", referralNotes: "urgent" },
      orders: [
        {
          activeIngredientId: 1,
          quantity: 1,
          dosageInstructions: "TDS",
        },
      ],
    });
  });

  it("omits the referral when Not Referred is selected", () => {
    const input = toCreateConsultInput(
      { ...formValues, referredFor: "Not Referred" },
      42,
    );
    expect(input.referral).toBeUndefined();
  });

  it("trims referral notes", () => {
    expect(
      toCreateConsultInput(
        { ...formValues, referralNotes: "  check bloods  " },
        42,
      ).referral,
    ).toEqual({ referredFor: "Acute", referralNotes: "check bloods" });
  });

  it("maps blank referral notes to undefined", () => {
    const referral = toCreateConsultInput(
      { ...formValues, referralNotes: "   " },
      42,
    ).referral;
    expect(referral).toEqual({ referredFor: "Acute" });
    expect(referral?.referralNotes).toBeUndefined();
  });

  it("coerces ingredient ids to numbers and trims dosage instructions", () => {
    const input = toCreateConsultInput(
      {
        ...formValues,
        orders: [
          {
            activeIngredientId: "27",
            activeIngredientName: "Amoxicillin",
            quantity: 3,
            dosageInstructions: "  TDS  ",
          },
        ],
      },
      42,
    );
    expect(input.orders).toEqual([
      {
        activeIngredientId: 27,
        quantity: 3,
        dosageInstructions: "TDS",
      },
    ]);
  });
});

describe("toUpdateConsultInput", () => {
  it("maps the id and consult fields only", () => {
    expect(toUpdateConsultInput(formValues, 7)).toEqual({
      id: 7,
      pastMedicalHistory: "Asthma",
      consultation: "",
      treatmentPlan: "",
      remarks: "",
      diagnoses: [{ details: "Wheeze", category: "Respiratory" }],
    });
  });

  it("does not send referral or order fields", () => {
    const input = toUpdateConsultInput(formValues, 7);
    expect(input).not.toHaveProperty("referral");
    expect(input).not.toHaveProperty("orders");
  });
});
