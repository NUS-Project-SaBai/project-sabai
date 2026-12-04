import type { DentalDiagnosis, DentalWithDiagnoses } from "@/db/schema/dental";

export type DentalDiagnosisFormValues = {
  // useFieldArray needs objects, so each diagnosis is wrapped.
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
 * Maps form values to the router payload. Always sends the full list so the
 * router replaces the saved diagnoses; blank textboxes are dropped.
 */
export function toDentalDiagnosisPayload(values: DentalDiagnosisFormValues) {
  return {
    diagnoses: values.diagnoses
      .map(({ description }) => description.trim())
      .filter(Boolean),
  };
}

/**
 * Maps a saved record (or none) to the consultation form's values.
 *
 * Column values share the record's column types, so loading them is just
 * picking the form's columns (the keys of `columnDefaults`) from the record;
 * missing ones fall back to the default. Diagnoses live in their own table and
 * are mapped separately.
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
