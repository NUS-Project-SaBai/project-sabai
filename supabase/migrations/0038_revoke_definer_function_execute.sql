-- Functions are executable by PUBLIC by default, which includes the anon and
-- authenticated roles exposed through the Data API. Both functions are
-- SECURITY DEFINER, so drop the default grant. The app connects directly as
-- the table owner via DATABASE_URL, so the trigger and app writes keep working.
REVOKE EXECUTE ON FUNCTION public.log_medication_stock_changes() FROM PUBLIC, anon, authenticated;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.get_current_user_id() FROM PUBLIC, anon, authenticated;
