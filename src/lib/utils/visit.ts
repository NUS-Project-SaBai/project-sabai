const visitDateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** Formats a visit date, e.g. "22 June 2026, 14:30". */
export function formatVisitDate(date: Date): string {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return "Invalid Date";
  return visitDateFormatter.format(value);
}

/** Formats a visit's local time on a 24-hour clock, e.g. "14:30". */
export function formatVisitTime(date: Date): string {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return "Invalid Date";
  const hours = String(value.getHours()).padStart(2, "0");
  const minutes = String(value.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

const shortTime = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
});
const shortDay = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
});
const shortDayYear = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * A visit date for dense lists: "Today 14:30", "Yesterday 09:05",
 * "3 Dec 14:30" this year, "3 Dec 2025" before.
 */
export function formatShortVisitDate(date: Date | string, now = new Date()) {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return "Invalid Date";
  const days = Math.round(
    (startOfDay(now).getTime() - startOfDay(value).getTime()) / 86_400_000,
  );
  if (days === 0) return `Today ${shortTime.format(value)}`;
  if (days === 1) return `Yesterday ${shortTime.format(value)}`;
  if (value.getFullYear() === now.getFullYear()) {
    return `${shortDay.format(value)} ${shortTime.format(value)}`;
  }
  return shortDayYear.format(value);
}

/** Hours a visit counts as "this clinic session"; no midnight cut-off. */
export const RECENT_VISIT_HOURS = 12;

/**
 * How far in the future a visit may start and still count as recent. Visit
 * times come from the server clock and `now` from the device (and a ticking
 * clock lags by up to a tick), so a visit that just started can look a few
 * minutes ahead; it belongs in the queue, not under "other patients".
 */
export const VISIT_CLOCK_SKEW_MINUTES = 15;

/**
 * Whether a visit started within the last `RECENT_VISIT_HOURS` (or up to
 * `VISIT_CLOCK_SKEW_MINUTES` ahead of `now`).
 */
export function isRecentVisit(
  date: Date | string | null | undefined,
  now: Date | number = new Date(),
) {
  if (!date) return false;
  const elapsed = new Date(now).getTime() - new Date(date).getTime();
  return (
    elapsed >= -VISIT_CLOCK_SKEW_MINUTES * 60_000 &&
    elapsed < RECENT_VISIT_HOURS * 3_600_000
  );
}

/** Time since a recent visit started, e.g. "25 min" or "2 h 10 min". */
export function formatElapsed(date: Date | string, now = new Date()) {
  const minutes = Math.max(
    0,
    Math.floor((now.getTime() - new Date(date).getTime()) / 60_000),
  );
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}
