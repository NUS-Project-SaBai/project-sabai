CREATE TABLE "dental_attachments" (
	"visit_id" integer NOT NULL,
	"file_id" integer NOT NULL,
	CONSTRAINT "dental_attachments_visit_id_file_id_pk" PRIMARY KEY("visit_id","file_id")
);
--> statement-breakpoint
ALTER TABLE "dental_attachments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "dental_attachments" ADD CONSTRAINT "dental_attachments_visit_id_visits_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."visits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dental_attachments" ADD CONSTRAINT "dental_attachments_file_id_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."files"("id") ON DELETE cascade ON UPDATE no action;