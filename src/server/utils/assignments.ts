import { eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { db } from "@/db/drizzle";
import type { Tx } from "@/db/withUserTransaction";
import { villageCodes } from "@/db/schema/villageCodes";
import { referralPartners } from "@/db/schema/referralPartners";

type DbExecutor = typeof db | Tx;

export const HIDDEN_VILLAGE_MESSAGE =
  "This village code is hidden and can't be used for new visits. Choose another village, or show it again in Settings.";
export const MISSING_VILLAGE_MESSAGE =
  "The selected village code no longer exists. It may have been deleted; please refresh and try again.";
export const INACTIVE_PARTNER_MESSAGE =
  "This referral partner is inactive and can't be chosen. Choose another partner, or reactivate it in Settings.";
export const MISSING_PARTNER_MESSAGE =
  "The selected referral partner no longer exists. It may have been deleted; please refresh and try again.";

/**
 * Throws CONFLICT unless the village code exists and is visible. Only for new
 * assignments (a new visit, or moving a visit to another village): visits
 * already at a now-hidden village stay valid.
 */
export async function assertVillageCodeAssignable(
  executor: DbExecutor,
  villageCodeId: number,
) {
  const [code] = await executor
    .select({ isVisible: villageCodes.isVisible })
    .from(villageCodes)
    .where(eq(villageCodes.id, villageCodeId))
    .limit(1);

  if (!code) {
    throw new TRPCError({ code: "CONFLICT", message: MISSING_VILLAGE_MESSAGE });
  }
  if (!code.isVisible) {
    throw new TRPCError({ code: "CONFLICT", message: HIDDEN_VILLAGE_MESSAGE });
  }
}

/**
 * Throws CONFLICT unless the referral partner exists and is active. Only for
 * choosing a partner: a referral already sent to a now-inactive partner
 * still saves while the partner is unchanged.
 */
export async function assertReferralPartnerAssignable(
  executor: DbExecutor,
  partnerId: string,
) {
  const [partner] = await executor
    .select({ isActive: referralPartners.isActive })
    .from(referralPartners)
    .where(eq(referralPartners.id, partnerId))
    .limit(1);

  if (!partner) {
    throw new TRPCError({ code: "CONFLICT", message: MISSING_PARTNER_MESSAGE });
  }
  if (!partner.isActive) {
    throw new TRPCError({
      code: "CONFLICT",
      message: INACTIVE_PARTNER_MESSAGE,
    });
  }
}
