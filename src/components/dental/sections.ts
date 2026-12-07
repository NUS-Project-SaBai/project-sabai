/** The dental form's sections, in order: panel ids, titles and jump-bar tabs. */
export const DENTAL_SECTIONS = [
  { id: "dental-history", title: "Dental History", tab: "History" },
  { id: "chief-complaint", title: "Chief Complaint", tab: "Complaint" },
  { id: "mouth-photo", title: "Mouth Photo", tab: "Photo" },
  { id: "clinical-examination", title: "Clinical Examination", tab: "Exam" },
  { id: "dental-diagnosis", title: "Dental Diagnosis", tab: "Diagnosis" },
  { id: "treatment-provided", title: "Treatment Provided", tab: "Treatment" },
  { id: "referral", title: "Referral", tab: "Referral" },
  { id: "remarks", title: "Remarks", tab: "Remarks" },
] as const;

export type DentalSectionId = (typeof DENTAL_SECTIONS)[number]["id"];

export const dentalSection = (id: DentalSectionId) =>
  DENTAL_SECTIONS.find((section) => section.id === id)!;
