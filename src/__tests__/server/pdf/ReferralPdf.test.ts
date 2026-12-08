// @vitest-environment node
//
// Renders the referral PDF for real (no mocks), so a missing or renamed font
// file, or a field the layout cannot handle, fails here instead of in production.
import { describe, it, expect } from "vitest";
import {
  referralPdfFilename,
  renderReferralPdf,
  renderDentalReferralPdf,
  type ReferralPdfData,
} from "@/server/pdf/ReferralPdf";

const MOCK_REFERRAL_PDF_DATA: ReferralPdfData = {
  referral: {
    id: 42,
    referredFor: "Cardiology",
    referralNotes: "Murmur heard.\nPlease arrange echo.",
    createdAt: new Date("2026-06-22T03:30:00Z"),
    guardiansContacted: "Yes",
    classOfService: "ImagingDiagnostics",
    descriptionOfService: "Echocardiogram",
    patientSummaryFromScreening: "អ្នកជំងឺស្រី ឈឺទ្រូង", // Khmer needs the fallback font
    remarksAtBooth: null,
  },
  consult: {
    id: 7,
    date: new Date("2026-06-21T23:30:00Z"),
    pastMedicalHistory: "Hypertension",
    consultation: "Chest pain on exertion",
    treatmentPlan: "Refer for echo",
    remarks: null,
  },
  doctor: { name: "Dr Test" },
  patient: {
    id: 12,
    name: "សុខ ស្រីមុំ (Sok Sreymom)",
    gender: "female",
    dateOfBirth: new Date("1981-03-15T00:00:00Z"),
    drugAllergy: "NKDA",
  },
  village: { code: "PC", name: "Prey Chhor" },
  partner: { name: "Provincial Hospital" },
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
      referral: {
        ...MOCK_REFERRAL_PDF_DATA.referral,
        referralNotes: null,
        guardiansContacted: null,
        classOfService: null,
        descriptionOfService: null,
        patientSummaryFromScreening: null,
      },
      consult: {
        ...MOCK_REFERRAL_PDF_DATA.consult,
        pastMedicalHistory: null,
        consultation: null,
        treatmentPlan: null,
      },
      partner: null,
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
      referralPdfFilename({
        ...MOCK_REFERRAL_PDF_DATA,
        village: { ...MOCK_REFERRAL_PDF_DATA.village, code: 'P"C ក' },
      }),
    ).toBe("referral42_P_C__0012.pdf");
  });
});

it("renders a dental referral with the Khmer font and multiline notes", async () => {
  const { patient, village, consult } = MOCK_REFERRAL_PDF_DATA;
  const pdf = await renderDentalReferralPdf({
    patient,
    village,
    visitDate: consult.date,
    referral: {
      id: 1,
      createdAt: null,
      reason: "restorative",
      priority: "urgent",
      notes: "Review tooth.\nArrange follow-up.",
      facility: "Dental clinic",
    },
  });
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  expect(pdf.length).toBeGreaterThan(5000);
});
