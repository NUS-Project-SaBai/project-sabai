CREATE TYPE "public"."dental_referral_priority" AS ENUM('urgent', 'early', 'routine');--> statement-breakpoint
CREATE TYPE "public"."dental_referral_reason" AS ENUM('restorative', 'extraction', 'perio', 'other', 'not referred');--> statement-breakpoint
ALTER TABLE "dental" ADD COLUMN "referred_for" "dental_referral_reason";--> statement-breakpoint
ALTER TABLE "dental" ADD COLUMN "referral_priority" "dental_referral_priority";--> statement-breakpoint
ALTER TABLE "dental" ADD COLUMN "referral_notes" varchar(255);--> statement-breakpoint
ALTER TABLE "dental" ADD COLUMN "recommended_facility" varchar(255);