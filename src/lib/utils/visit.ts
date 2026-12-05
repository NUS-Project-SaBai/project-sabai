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

/** Formats a visit's local time, e.g. "02:30:00 pm". */
export function formatVisitTime(date: Date): string {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return "Invalid Date";
  return value.toLocaleTimeString();
}
