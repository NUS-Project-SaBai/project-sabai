// Referral runs store a plain local date ("2026-12-08") and time ("09:00:00")
// with no timezone. These helpers format them without going through the
// runtime's timezone, so a run always shows the day and time it was saved as.

const RUN_DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-12-08" → "Tue 8 Dec 2026". */
export function formatRunDate(date: string) {
  // Built from the parts, since the punctuation between them differs across
  // ICU versions (e.g. "Tue, 8 Dec 2026").
  const parts = RUN_DATE_FORMAT.formatToParts(new Date(`${date}T00:00:00Z`));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value;
  return `${part("weekday")} ${part("day")} ${part("month")} ${part("year")}`;
}

/** "09:00:00" or "09:00" → "9:00 AM"; "13:30:00" → "1:30 PM". */
export function formatRunTime(time: string) {
  const [hours, minutes] = time.split(":");
  const hour = Number(hours);
  const period = hour < 12 ? "AM" : "PM";
  return `${hour % 12 || 12}:${minutes} ${period}`;
}

/** "09:00:00" → "09:00", the value an <input type="time"> takes. */
export function toTimeInputValue(time: string) {
  return time.slice(0, 5);
}
