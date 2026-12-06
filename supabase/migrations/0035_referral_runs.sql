CREATE TABLE "referral_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"time" time NOT NULL,
	"is_accepting_new_referrals" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "referral_runs_date_time_unique" UNIQUE("date","time")
);
--> statement-breakpoint
ALTER TABLE "referral_runs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "referrals" ADD COLUMN "referral_run_id" integer;--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referral_run_id_referral_runs_id_fk" FOREIGN KEY ("referral_run_id") REFERENCES "public"."referral_runs"("id") ON DELETE restrict ON UPDATE no action;