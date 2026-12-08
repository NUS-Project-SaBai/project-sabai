ALTER TABLE "referrals" ALTER COLUMN "consult_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "referrals" ADD COLUMN "dental_id" integer;--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_dental_id_dental_id_fk" FOREIGN KEY ("dental_id") REFERENCES "public"."dental"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_dental_id_unique" UNIQUE("dental_id");--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_exactly_one_source" CHECK (("referrals"."consult_id" is null) <> ("referrals"."dental_id" is null));--> statement-breakpoint
INSERT INTO public.referrals (dental_id, referred_for, referral_summary, referral_notes, created_at)
SELECT d.id, 'Dental', concat_ws(' · ', d.referred_for, d.referral_priority),
       d.referral_notes, coalesce(d.created_at, v.date)
FROM public.dental d
JOIN public.visits v ON v.id = d.visit_id
WHERE d.referred_for <> 'not referred'
ON CONFLICT (dental_id) DO NOTHING;
--> statement-breakpoint
CREATE FUNCTION public.sync_dental_referral() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.visit_id IS NOT NULL AND NEW.referred_for <> 'not referred' THEN
    INSERT INTO public.referrals (dental_id, referred_for, referral_summary, referral_notes)
    VALUES (NEW.id, 'Dental', concat_ws(' · ', NEW.referred_for, NEW.referral_priority), NEW.referral_notes)
    ON CONFLICT (dental_id) DO UPDATE SET
      referral_summary = EXCLUDED.referral_summary,
      referral_notes = EXCLUDED.referral_notes,
      updated_at = now();
  ELSIF EXISTS (SELECT 1 FROM public.referrals WHERE dental_id = NEW.id) THEN
    RAISE EXCEPTION 'This dental referral has already been issued. Manage its status on the Referrals page.'
      USING ERRCODE = '23514', CONSTRAINT = 'dental_referral_already_issued';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.sync_dental_referral() FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
CREATE TRIGGER sync_dental_referral
AFTER INSERT OR UPDATE OF referred_for, referral_priority, referral_notes, visit_id ON public.dental
FOR EACH ROW EXECUTE FUNCTION public.sync_dental_referral();
