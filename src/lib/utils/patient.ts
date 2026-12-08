/**
 * Pads a patient ID to at least four digits, e.g. 12 → "0012".
 */
export function formatPatientId(id: number) {
  return id.toString().padStart(4, "0");
}

/**
 * Prefixes the padded ID with the village code when available, e.g. "PC0012".
 */
export function formatPatientCode(villageCode: string | null, id: number) {
  return `${villageCode ?? ""}${formatPatientId(id)}`;
}

/**
 * Name with padded ID for display, e.g. "Alice Tan (0012)".
 * Use wherever a patient is identified by name so similar names stay distinguishable.
 */
export function formatPatientNameWithId(id: number, name: string) {
  return `${name} (${formatPatientId(id)})`;
}

/**
 * Age in whole years on a given date (today by default).
 * @param asOf - Date to measure the age at, e.g. the date a referral was made.
 */
export function calculateAge(dateOfBirth: Date, asOf: Date = new Date()) {
  const birthDate = new Date(dateOfBirth);
  const now = new Date(asOf);

  let age = now.getFullYear() - birthDate.getFullYear();
  const monthDifference = now.getMonth() - birthDate.getMonth();

  if (
    monthDifference < 0 ||
    (monthDifference === 0 && now.getDate() < birthDate.getDate())
  ) {
    age -= 1;
  }

  return age;
}
