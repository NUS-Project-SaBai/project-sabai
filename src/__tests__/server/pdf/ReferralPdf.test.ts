// @vitest-environment node
//
// Renders the referral PDF for real (no mocks), so a missing or renamed font
// file, or a field the layout cannot handle, fails here instead of in production.
import { describe, it, expect } from "vitest";
import {
  referralPdfFilename,
  renderReferralPdf,
  type ReferralPdfData,
} from "@/server/pdf/ReferralPdf";

const MOCK_REFERRAL_PDF_DATA: ReferralPdfData = {
  id: 42,
  referredFor: "Cardiology",
  referralNotes: "Murmur heard.\nPlease arrange echo.",
  createdAt: new Date("2026-06-22T03:30:00Z"),
  referredToName: "Provincial Hospital",
  guardiansContacted: "Yes",
  classOfService: "ImagingDiagnostics",
  descriptionOfService: "Echocardiogram",
  patientSummaryFromScreening: "អ្នកជំងឺស្រី ឈឺទ្រូង", // Khmer needs the fallback font
  remarksAtBooth: null,
  consultId: 7,
  consultDate: new Date("2026-06-21T23:30:00Z"),
  pastMedicalHistory: "Hypertension",
  consultation: "Chest pain on exertion",
  treatmentPlan: "Refer for echo",
  consultRemarks: null,
  doctorName: "Dr Test",
  patientId: 12,
  patientName: "សុខ ស្រីមុំ (Sok Sreymom)",
  patientGender: "female",
  patientDateOfBirth: new Date("1981-03-15T00:00:00Z"),
  patientDrugAllergy: "NKDA",
  villageCode: "PC",
  villageName: "Prey Chhor",
  diagnoses: [{ category: "Chronic", details: "Hypertension" }],
};

describe("renderReferralPdf()", () => {
  it("renders a PDF with Khmer and English text", async () => {
    // When
    const pdf = await renderReferralPdf(MOCK_REFERRAL_PDF_DATA);
    // Then - a non-trivial PDF document comes back
    expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(5_000);
  });

  it("renders when every optional field is empty", async () => {
    // Given - a referral with nothing filled in beyond the required columns
    const sparse: ReferralPdfData = {
      ...MOCK_REFERRAL_PDF_DATA,
      referralNotes: null,
      referredToName: null,
      guardiansContacted: null,
      classOfService: null,
      descriptionOfService: null,
      patientSummaryFromScreening: null,
      pastMedicalHistory: null,
      consultation: null,
      treatmentPlan: null,
      diagnoses: [],
    };
    // When
    const pdf = await renderReferralPdf(sparse);
    // Then
    expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
  });
});

describe("referralPdfFilename()", () => {
  it("names the file after the referral and patient code", () => {
    expect(referralPdfFilename(MOCK_REFERRAL_PDF_DATA)).toBe(
      "referral42_PC0012.pdf",
    );
  });

  it("replaces characters that would break the download header", () => {
    expect(
      referralPdfFilename({ ...MOCK_REFERRAL_PDF_DATA, villageCode: 'P"C ក' }),
    ).toBe("referral42_P_C__0012.pdf");
  });
});
