import type { DentalWithDiagnoses } from "@/db/schema/dental";
import {
  toDentalConsultationFormValues,
  toDentalConsultationPayload,
  toDentalDiagnosisFormValues,
  toDentalDiagnosisPayload,
} from "@/lib/mappers/dental.mapper";

const diagnosisRows = (descriptions: string[]) =>
  descriptions.map((description, index) => ({
    id: index + 1,
    dentalId: 1,
    description,
  }));

const dentalRecord = (fields: Partial<DentalWithDiagnoses>) =>
  ({ diagnoses: [], ...fields }) as DentalWithDiagnoses;

describe("toDentalDiagnosisFormValues", () => {
  it("returns an empty list when there is no saved record", () => {
    expect(toDentalDiagnosisFormValues(null)).toEqual({ diagnoses: [] });
  });

  it("keeps the saved order", () => {
    const record = {
      diagnoses: diagnosisRows(["Caries on 36", "Gingivitis", "Calculus"]),
    };

    expect(toDentalDiagnosisFormValues(record)).toEqual({
      diagnoses: [
        { description: "Caries on 36" },
        { description: "Gingivitis" },
        { description: "Calculus" },
      ],
    });
  });
});

describe("toDentalDiagnosisPayload", () => {
  it("keeps the entered order", () => {
    const payload = toDentalDiagnosisPayload({
      diagnoses: [{ description: "Gingivitis" }, { description: "Calculus" }],
    });

    expect(payload).toEqual({ diagnoses: ["Gingivitis", "Calculus"] });
  });

  it("drops blank and whitespace-only textboxes", () => {
    const payload = toDentalDiagnosisPayload({
      diagnoses: [
        { description: "" },
        { description: "Caries on 36" },
        { description: "   " },
        { description: "Gingivitis" },
      ],
    });

    expect(payload).toEqual({ diagnoses: ["Caries on 36", "Gingivitis"] });
  });

  it("trims surrounding whitespace", () => {
    const payload = toDentalDiagnosisPayload({
      diagnoses: [{ description: "  Caries on 36 \n" }],
    });

    expect(payload).toEqual({ diagnoses: ["Caries on 36"] });
  });

  it("sends an empty list when every diagnosis is removed, so saved ones are cleared", () => {
    expect(toDentalDiagnosisPayload({ diagnoses: [] })).toEqual({
      diagnoses: [],
    });
  });
});

describe("toDentalConsultationFormValues", () => {
  const columnDefaults = {
    chiefComplaint: null as string | null,
    missingTeeth: false as boolean | null,
  };

  it("uses the defaults and no diagnoses when there is no saved record", () => {
    expect(toDentalConsultationFormValues(null, columnDefaults)).toEqual({
      chiefComplaint: null,
      missingTeeth: false,
      diagnoses: [],
    });
  });

  it("picks the form's columns from the record and maps its diagnoses", () => {
    const record = dentalRecord({
      id: 1,
      visitId: 9,
      chiefComplaint: "Toothache",
      missingTeeth: true,
      diagnoses: diagnosisRows(["Caries on 36", "Gingivitis"]),
    });

    expect(toDentalConsultationFormValues(record, columnDefaults)).toEqual({
      chiefComplaint: "Toothache",
      missingTeeth: true,
      diagnoses: [
        { description: "Caries on 36" },
        { description: "Gingivitis" },
      ],
    });
  });

  it("falls back to the default for columns the record leaves null", () => {
    const record = dentalRecord({
      chiefComplaint: "Toothache",
      missingTeeth: null,
    });

    expect(toDentalConsultationFormValues(record, columnDefaults)).toEqual({
      chiefComplaint: "Toothache",
      missingTeeth: false,
      diagnoses: [],
    });
  });
});

describe("toDentalConsultationPayload", () => {
  it("passes columns through and maps the diagnoses", () => {
    const payload = toDentalConsultationPayload({
      chiefComplaint: "Toothache",
      missingTeeth: true,
      diagnoses: [{ description: " Caries on 36 " }, { description: "" }],
    });

    expect(payload).toEqual({
      chiefComplaint: "Toothache",
      missingTeeth: true,
      diagnoses: ["Caries on 36"],
    });
  });
});
