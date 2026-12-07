import { useCallback, useSyncExternalStore } from "react";

/**
 * Recently opened patients (most recent first), listed when the search box
 * is empty. Device-local, and cleared on sign-out because devices are shared.
 */
// Versioned so a future change of shape can ignore old entries.
const KEY = "sabai.recent-patients.v1";
const MAX = 8;
const EMPTY: number[] = [];

const listeners = new Set<() => void>();
let cached: number[] | null = null;

function read(): number[] {
  if (cached) return cached;
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(KEY) ?? "[]",
    );
    cached = Array.isArray(parsed)
      ? parsed.filter((id): id is number => Number.isInteger(id))
      : [];
  } catch {
    cached = [];
  }
  return cached;
}

function write(ids: number[]) {
  cached = ids;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    // Private mode or full storage: the list just isn't kept.
  }
  listeners.forEach((listener) => listener());
}

// Another tab opened a patient or signed out: re-read on the next render.
function onStorage(event: StorageEvent) {
  if (event.key !== null && event.key !== KEY) return;
  cached = null;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

/** Puts a patient at the top of the recent list. */
export function rememberPatient(id: number) {
  if (typeof window === "undefined" || !Number.isInteger(id) || id <= 0) return;
  write([id, ...read().filter((existing) => existing !== id)].slice(0, MAX));
}

/** Forgets every recent patient (on sign-out). */
export function clearRecentPatients() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Nothing stored.
  }
  cached = [];
  listeners.forEach((listener) => listener());
}

export function useRecentPatients() {
  const recentIds = useSyncExternalStore(subscribe, read, () => EMPTY);
  const remember = useCallback((id: number) => rememberPatient(id), []);
  return { recentIds, remember };
}
