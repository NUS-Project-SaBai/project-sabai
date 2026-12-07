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

/** Free-text answers that mean "no known drug allergy". */
const NO_ALLERGY =
  /^(-+|nil|none|no|nka|nkda|n\/?a|no known( drug)? allerg(y|ies))$/i;

/**
 * Splits the free-text drug allergy answer into separate allergies (commas,
 * semicolons, slashes, new lines, "and"). "None"-style answers give `[]`.
 */
export function parseDrugAllergies(value: string | null | undefined) {
  const text = value?.trim() ?? "";
  if (text === "" || NO_ALLERGY.test(text)) return [];

  return text
    .split(/[,;/\n]|\band\b|&/i)
    .map((item) => item.trim())
    .filter((item) => item !== "" && !NO_ALLERGY.test(item));
}

/** "M" or "F" for a gender value, for dense list columns. */
export function genderInitial(gender: string) {
  return gender.trim().charAt(0).toUpperCase();
}

/** The patient's card schemes as short names, e.g. ["POOR", "BS2"]. */
export function patientCards(patient: {
  hasPoorCard: boolean;
  hasBS2Card: boolean;
  hasSabaiCard: boolean;
}) {
  return [
    patient.hasPoorCard && "POOR",
    patient.hasBS2Card && "BS2",
    patient.hasSabaiCard && "Sabai",
  ].filter((card): card is string => Boolean(card));
}
