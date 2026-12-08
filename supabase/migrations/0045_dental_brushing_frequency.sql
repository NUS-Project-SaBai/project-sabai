CREATE TYPE "public"."dental_brushing_frequency_new" AS ENUM(
  'more than twice a day',
  'once a day',
  'less than once a day',
  'never'
);--> statement-breakpoint
ALTER TABLE "dental" ALTER COLUMN "brushing_frequency" TYPE "public"."dental_brushing_frequency_new" USING (
  CASE "brushing_frequency"::text
    WHEN '3+ times' THEN 'more than twice a day'
    WHEN 'once' THEN 'once a day'
    WHEN 'twice' THEN 'once a day'
    WHEN 'occasionally' THEN 'less than once a day'
    WHEN 'never' THEN 'never'
    ELSE NULL
  END
)::"public"."dental_brushing_frequency_new";--> statement-breakpoint
DROP TYPE "public"."dental_brushing_frequency";--> statement-breakpoint
ALTER TYPE "public"."dental_brushing_frequency_new" RENAME TO "dental_brushing_frequency";
