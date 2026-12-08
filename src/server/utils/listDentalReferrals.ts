import { and, desc, eq, isNotNull, ne, sql } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { dental } from "@/db/schema/dental";
import { patients, visits } from "@/db/schema/patients";
import { villageCodes } from "@/db/schema/villageCodes";
import { blankToNull } from "@/lib/validation/text";
import { INITIAL_REFERRAL_STATE } from "@/lib/constants/referralStates";

export type DentalReferralListRow = {
  id: number;
  reason: string;
  referralPriority: string | null;
  referralNotes: string | null;
  recommendedFacility: string | null;
  createdAt: Date | null;
  visitDate: Date;
  patientId: number;
  patientName: string;
  patientGender: string;
  patientDateOfBirth: Date;
  patientContactNo: string | null;
  patientHasPoorCard: boolean;
  patientHasBS2Card: boolean;
  patientHasSabaiCard: boolean;
  patientImagePublicId: string;
  villageCodeId: number;
  villageCode: string;
  villageColorHex: string;
};

/**
 * Maps a dental consultation referral into the shape the referrals list uses
 * for consult-based rows. Booth / run / money fields are defaults: dental has
 * no columns for them yet.
 */
export function toDentalReferralListItem(row: DentalReferralListRow) {
  const createdAt = row.createdAt ?? row.visitDate;
  const summary = blankToNull(
    row.referralPriority
      ? `${row.reason} · ${row.referralPriority}`
      : row.reason,
  );
  const noteParts = [
    blankToNull(row.referralNotes),
    blankToNull(row.recommendedFacility)
      ? `Recommended facility: ${row.recommendedFacility!.trim()}`
      : null,
  ].filter((part): part is string => part != null);

  return {
    source: "dental" as const,
    id: row.id,
    referredFor: "Dental",
    referralSummary: summary,
    referralNotes: noteParts.length > 0 ? noteParts.join("\n") : null,
    referralState: INITIAL_REFERRAL_STATE,
    consultId: null,
    createdAt,
    updatedAt: createdAt,
    referredToId: null,
    referredToName: null,
    memberInChargeId: null,
    guardiansContacted: null,
    classOfService: null,
    descriptionOfService: null,
    patientSummaryFromScreening: null,
    remarksAtBooth: null,
    memberOnRunId: null,
    presentAtReferralParty: false,
    referralOutcome: null,
    followUp: false,
    doctorsUpdated: false,
    amountPaidUsd: null,
    amountPaidRiels: null,
    memberWhoPaidId: null,
    consultDate: row.visitDate,
    doctorId: null,
    patientId: row.patientId,
    patientName: row.patientName,
    patientGender: row.patientGender,
    patientDateOfBirth: row.patientDateOfBirth,
    patientContactNo: row.patientContactNo,
    patientHasPoorCard: row.patientHasPoorCard,
    patientHasBS2Card: row.patientHasBS2Card,
    patientHasSabaiCard: row.patientHasSabaiCard,
    patientImagePublicId: row.patientImagePublicId,
    villageCodeId: row.villageCodeId,
    villageCode: row.villageCode,
    villageColorHex: row.villageColorHex,
    referralRunId: null,
    runDate: null,
    runTime: null,
  };
}

/**
 * Dental consultations that asked for a referral (anything except unanswered
 * or "not referred"). The referrals page lists these alongside normal
 * `referrals` rows.
 */
export async function listDentalReferrals() {
  const rows = await db
    .select({
      id: dental.id,
      reason: dental.referredFor,
      referralPriority: dental.referralPriority,
      referralNotes: dental.referralNotes,
      recommendedFacility: dental.recommendedFacility,
      createdAt: dental.createdAt,
      visitDate: visits.date,
      patientId: patients.id,
      patientName: patients.name,
      patientGender: patients.gender,
      patientDateOfBirth: patients.dateOfBirth,
      patientContactNo: patients.contactNo,
      patientHasPoorCard: patients.hasPoorCard,
      patientHasBS2Card: patients.hasBS2Card,
      patientHasSabaiCard: patients.hasSabaiCard,
      patientImagePublicId: patients.patientImagePublicId,
      villageCodeId: visits.villageCodeId,
      villageCode: villageCodes.code,
      villageColorHex: villageCodes.colorHex,
    })
    .from(dental)
    .innerJoin(visits, eq(dental.visitId, visits.id))
    .innerJoin(patients, eq(visits.patientId, patients.id))
    .innerJoin(villageCodes, eq(visits.villageCodeId, villageCodes.id))
    .where(
      and(
        isNotNull(dental.referredFor),
        ne(dental.referredFor, "not referred"),
      ),
    )
    .orderBy(
      desc(sql`coalesce(${dental.createdAt}, ${visits.date})`),
      desc(dental.id),
    );

  return rows.map((row) =>
    toDentalReferralListItem({
      ...row,
      // The where-clause excludes null reasons; drizzle still types the column
      // as nullable.
      reason: row.reason!,
    }),
  );
}
