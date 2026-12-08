import { describe, expect, it } from "vitest";
import { INITIAL_REFERRAL_STATE } from "@/lib/constants/referralStates";
import { toDentalReferralListItem } from "@/server/utils/listDentalReferrals";

describe("toDentalReferralListItem", () => {
  const baseRow = {
    id: 9,
    reason: "extraction" as const,
    referralPriority: "urgent" as const,
    referralNotes: "Deep caries",
    recommendedFacility: "Provincial Dental Clinic",
    createdAt: new Date("2026-12-01T10:00:00Z"),
    visitDate: new Date("2026-12-01T09:00:00Z"),
    patientId: 34,
    patientName: "Bob Lim",
    patientGender: "male",
    patientDateOfBirth: new Date("2010-01-01"),
    patientContactNo: null,
    patientHasPoorCard: false,
    patientHasBS2Card: false,
    patientHasSabaiCard: false,
    patientImagePublicId: "p/bob",
    villageCodeId: 2,
    villageCode: "PC",
    villageColorHex: "#2E86C1",
  };

  it("maps a dental referral into the referrals list shape", () => {
    expect(toDentalReferralListItem(baseRow)).toMatchObject({
      source: "dental",
      id: 9,
      referredFor: "Dental",
      referralSummary: "extraction · urgent",
      referralNotes:
        "Deep caries\nRecommended facility: Provincial Dental Clinic",
      referralState: INITIAL_REFERRAL_STATE,
      consultId: null,
      doctorId: null,
      referralRunId: null,
      consultDate: baseRow.visitDate,
      patientId: 34,
      patientName: "Bob Lim",
    });
  });

  it("falls back to the visit date when dental.createdAt is null", () => {
    const item = toDentalReferralListItem({ ...baseRow, createdAt: null });
    expect(item.createdAt).toEqual(baseRow.visitDate);
    expect(item.updatedAt).toEqual(baseRow.visitDate);
  });

  it("omits priority and facility when they were left unanswered", () => {
    expect(
      toDentalReferralListItem({
        ...baseRow,
        referralPriority: null,
        referralNotes: null,
        recommendedFacility: null,
      }),
    ).toMatchObject({
      referralSummary: "extraction",
      referralNotes: null,
    });
  });
});
