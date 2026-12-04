import {
  pgTable,
  serial,
  date,
  time,
  boolean,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

/*
Referral Runs Table:
One bus run taking referred patients out to referral partners, at a set date
and time during a clinic trip (e.g. 9am and 1pm on each clinic day).
- id: Primary key, auto-incrementing integer.
- date: Local date of the run (e.g. "2026-12-08"). A plain date, not a
  timestamp, so it never shifts between the server's and the clinic's timezones.
- time: Local departure time of the run (e.g. "09:00:00"). Plain wall-clock
  time for the same reason.
- isAcceptingNewReferrals: Whether the run can be picked for new referrals.
  Turn it off for past trips' runs instead of deleting them. Defaults to true.
- createdAt: Timestamp of when the record was created.
- updatedAt: Timestamp of when the record was last updated.

Each date and time pair is unique, so there is only one run per slot.
*/
export const referralRuns = pgTable(
  "referral_runs",
  {
    id: serial("id").primaryKey(),
    date: date("date", { mode: "string" }).notNull(),
    time: time("time").notNull(),
    isAcceptingNewReferrals: boolean("is_accepting_new_referrals")
      .default(true)
      .notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique("referral_runs_date_time_unique").on(table.date, table.time),
  ],
).enableRLS();

export type ReferralRun = typeof referralRuns.$inferSelect;
export type NewReferralRun = typeof referralRuns.$inferInsert;
