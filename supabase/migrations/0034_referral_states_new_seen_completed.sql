ALTER TABLE "referrals" ALTER COLUMN "referral_state" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "referrals" ALTER COLUMN "referral_state" SET DEFAULT 'New'::text;--> statement-breakpoint
DROP TYPE "public"."referral_state";--> statement-breakpoint
CREATE TYPE "public"."referral_state" AS ENUM('New', 'Seen', 'Completed');--> statement-breakpoint
ALTER TABLE "referrals" ALTER COLUMN "referral_state" SET DEFAULT 'New'::"public"."referral_state";--> statement-breakpoint
ALTER TABLE "referrals" ALTER COLUMN "referral_state" SET DATA TYPE "public"."referral_state" USING "referral_state"::"public"."referral_state";