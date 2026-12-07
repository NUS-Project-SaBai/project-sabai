import { queryView, type QueryLike } from "@/lib/machines/queryView";

/** Largest id a patient can have (a Postgres `integer`). */
const MAX_ID = 2_147_483_647;

/**
 * The patient id in a `/patient/[id]` URL: digits only and positive, so
 * "12abc", "0", "-1" and "1e3" are not quietly read as some other patient.
 */
export function parsePatientId(raw: string | string[] | undefined) {
  if (typeof raw !== "string" || !/^\d{1,10}$/.test(raw)) return null;
  const id = Number(raw);
  return id > 0 && id <= MAX_ID ? id : null;
}

/**
 * What the patient record page shows, derived from the route and the query.
 *
 * - `routing`: the router has not parsed the URL yet.
 * - `invalidId`: the URL is not a patient id (no request is made).
 * - `loading`: waiting for the patient.
 * - `notFound`: the server has no such patient.
 * - `error`: the load failed; it may exist, so offer a retry.
 * - `found`: the patient, with `refreshError` when a refetch failed.
 */
export type PatientRecordView<P> =
  | { kind: "routing" }
  | { kind: "invalidId"; raw: string }
  | { kind: "loading"; id: number }
  | { kind: "notFound"; id: number }
  | { kind: "error"; id: number; error: unknown }
  | { kind: "found"; id: number; patient: P; refreshError?: unknown };

export function patientRecordView<P>(
  route: { isReady: boolean; id: string | string[] | undefined },
  query: QueryLike<P | null>,
): PatientRecordView<P> {
  if (!route.isReady) return { kind: "routing" };
  const id = parsePatientId(route.id);
  if (id === null) {
    return {
      kind: "invalidId",
      raw: Array.isArray(route.id) ? route.id.join("/") : (route.id ?? ""),
    };
  }
  const view = queryView(query);
  switch (view.status) {
    case "pending":
      return { kind: "loading", id };
    case "error":
      return isNotFound(view.error)
        ? { kind: "notFound", id }
        : { kind: "error", id, error: view.error };
    case "empty":
      return { kind: "notFound", id };
    case "ready": {
      const patient = view.data;
      if (patient === null) return { kind: "notFound", id };
      return view.refreshError === undefined
        ? { kind: "found", id, patient }
        : { kind: "found", id, patient, refreshError: view.refreshError };
    }
  }
}

function isNotFound(error: unknown) {
  return (
    (error as { data?: { code?: unknown } } | null)?.data?.code === "NOT_FOUND"
  );
}
