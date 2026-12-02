import { useId } from "react";
import {
  ReferralList,
  type ReferralListItem,
} from "@/components/referrals/ReferralList";
import {
  formatRunDate,
  formatRunTime,
  groupReferralsByRun,
} from "@/lib/utils/referralRun";

const countText = (count: number) =>
  `${count} ${count === 1 ? "referral" : "referrals"}`;

function RunSection({
  title,
  referrals,
}: {
  title: string;
  referrals: ReferralListItem[];
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <h3
        id={headingId}
        className="border-b border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
      >
        {title} · {countText(referrals.length)}
      </h3>
      <ReferralList referrals={referrals} />
    </section>
  );
}

function DaySection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <h2
        id={headingId}
        className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-lg font-semibold text-slate-900"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * Referrals grouped by the day of their bus run, then by run time, so the
 * team can see who goes out on each run. A patient with several referrals
 * shows up once per referral. Referrals with no run are listed last.
 */
export function ReferralRunsView({
  referrals,
}: {
  referrals: ReferralListItem[];
}) {
  const { days, unscheduled } = groupReferralsByRun(referrals);

  return (
    <div className="divide-y divide-slate-300">
      {days.map((day) => (
        <DaySection key={day.date} title={formatRunDate(day.date)}>
          {day.runs.map((run) => (
            <RunSection
              key={run.runId}
              title={formatRunTime(run.time)}
              referrals={run.referrals}
            />
          ))}
        </DaySection>
      ))}
      {unscheduled.length > 0 && (
        <DaySection title={`Not scheduled · ${countText(unscheduled.length)}`}>
          <ReferralList referrals={unscheduled} />
        </DaySection>
      )}
    </div>
  );
}
