ALTER TABLE "referral_partners" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "consults_visit_id_idx" ON "consults" USING btree ("visit_id");--> statement-breakpoint
CREATE INDEX "diagnosis_consult_id_idx" ON "diagnosis" USING btree ("consult_id");--> statement-breakpoint
CREATE INDEX "orders_status_pending_idx" ON "orders" USING btree ("id") WHERE "orders"."status" = 'PENDING';