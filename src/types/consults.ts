import { z } from "zod";
import type { RouterOutput } from "@/utils/trpc";
import { consultFormSchema } from "@/lib/validation/consults";

export type ConsultFormValues = z.infer<typeof consultFormSchema>;

export type OrderFormValue = ConsultFormValues["orders"][number];

export const BLANK_CONSULT: ConsultFormValues = {
  pastMedicalHistory: "",
  consultation: "",
  treatmentPlan: "",
  remarks: "",
  diagnoses: [{ details: "", category: "" }],
  referredFor: "Not Referred",
  referralSummary: "",
  referralNotes: "",
  orders: [],
};

export type ConsultWithDiagnoses =
  RouterOutput["consultsRouter"]["getByVisitId"][number];
