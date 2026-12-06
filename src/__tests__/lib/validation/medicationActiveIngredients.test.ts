import {
  FALL_BELOW_MESSAGE,
  INGREDIENT_DEFAULT_VALUES,
  ingredientFormSchema,
  toIngredientFormValues,
} from "@/lib/validation/medicationActiveIngredients";

describe("ingredientFormSchema", () => {
  const valid = {
    name: "Paracetamol",
    unitOfMeasurement: "mg",
    fallBelow: 50,
  };

  it("accepts a valid ingredient", () => {
    expect(ingredientFormSchema.parse(valid)).toEqual(valid);
  });

  it("requires a name and a unit", () => {
    expect(ingredientFormSchema.safeParse({ ...valid, name: "" }).success).toBe(
      false,
    );
    expect(
      ingredientFormSchema.safeParse({ ...valid, unitOfMeasurement: "" })
        .success,
    ).toBe(false);
  });

  it("rejects zero, negative and empty thresholds with the positive-values message", () => {
    for (const fallBelow of [0, -1, Number.NaN]) {
      const result = ingredientFormSchema.safeParse({ ...valid, fallBelow });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe(FALL_BELOW_MESSAGE);
      }
    }
  });

  it("treats an existing null remark as an empty edit value", () => {
    expect(
      toIngredientFormValues({
        name: "Paracetamol",
        unitOfMeasurement: "mg",
        fallBelow: 50,
        remarks: null,
      }).remarks,
    ).toBe("");
  });

  it("starts a new form without a fabricated threshold", () => {
    expect(INGREDIENT_DEFAULT_VALUES.fallBelow).toBeUndefined();
  });
});
