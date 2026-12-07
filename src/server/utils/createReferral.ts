import { referrals } from "@/db/schema/referrals";
import { db } from "@/db/drizzle";
import type { Tx } from "@/db/withUserTransaction";
import type { ReferralCategory } from "@/lib/constants/referralCategories";
import { blankToNull } from "@/lib/validation/text";
import { INITIAL_REFERRAL_STATE } from "@/lib/constants/referralStates";

type DbExecutor = typeof db | Tx;

type InsertReferralInput = {
  consultId: number;
  referredFor: ReferralCategory;
  referralSummary?: string;
  referralNotes?: string | null;
};

/** Creates a referral for a consult in the initial state. */
export async function insertReferral(
  executor: DbExecutor,
  {
    consultId,
    referredFor,
    referralSummary,
    referralNotes,
  }: InsertReferralInput,
) {
  const [referral] = await executor
    .insert(referrals)
    .values({
      consultId,
      referredFor,
      referralSummary: blankToNull(referralSummary),
      referralNotes: referralNotes ?? null,
      referralState: INITIAL_REFERRAL_STATE,
    })
    .returning();

  return referral;
}
