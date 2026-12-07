import type { DentalDiagnosis, DentalWithDiagnoses } from "@/db/schema/dental";

export type DentalDiagnosisFormValues = {
  diagnoses: { description: string }[];
};

type DentalDiagnosisRecord = { diagnoses: DentalDiagnosis[] };

/** Maps a saved record (or none) to form values, keeping entry order. */
export function toDentalDiagnosisFormValues(
  record: DentalDiagnosisRecord | null,
): DentalDiagnosisFormValues {
  return {
    diagnoses: (record?.diagnoses ?? []).map(({ description }) => ({
      description,
    })),
  };
}

/**
 * Sends the full list, which replaces the saved diagnoses; blank entries are
 * dropped.
 */
export function toDentalDiagnosisPayload(values: DentalDiagnosisFormValues) {
  return {
    diagnoses: values.diagnoses
      .map(({ description }) => description.trim())
      .filter(Boolean),
  };
}

/**
 * Maps a saved record (or none) to the consultation form: picks the columns
 * named in `columnDefaults` from the record, falling back to the default when
 * null, and adds the diagnoses.
 */
export function toDentalConsultationFormValues<
  C extends Partial<Omit<DentalWithDiagnoses, "diagnoses">>,
>(
  record: DentalWithDiagnoses | null,
  columnDefaults: C,
): C & DentalDiagnosisFormValues {
  const columns = record
    ? (Object.fromEntries(
        Object.entries(columnDefaults).map(([key, fallback]) => [
          key,
          record[key as keyof C & keyof DentalWithDiagnoses] ?? fallback,
        ]),
      ) as C)
    : columnDefaults;
  return { ...columns, ...toDentalDiagnosisFormValues(record) };
}

/** Column values go to the router as they are; diagnoses are mapped. */
export function toDentalConsultationPayload<
  V extends DentalDiagnosisFormValues,
>({ diagnoses, ...columns }: V) {
  return { ...columns, ...toDentalDiagnosisPayload({ diagnoses }) };
}
