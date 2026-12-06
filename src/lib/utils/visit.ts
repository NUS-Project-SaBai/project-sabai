const visitDateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * Formats a visit date into a readable string in GB locale,
 * e.g. "22 June 2026, 14:30".
 *
 * @param {Date} date - The date to format.
 * @returns {string} Formatted date string in GB locale.
 */
export function formatVisitDate(date: Date): string {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return "Invalid Date";
  return visitDateFormatter.format(value);
}

/**
 * Formats just the time of a visit in the runtime's local time zone, e.g.
 * "02:30:00 pm". Kept separate from {@link formatVisitDate} for the compact
 * visit-history rows.
 *
 * @param {Date} date - The date whose local time should be shown.
 * @returns {string} Formatted local time string.
 */
export function formatVisitTime(date: Date): string {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return "Invalid Date";
  return value.toLocaleTimeString();
}
