import { useCallback, useState } from "react";

function read(key: string | undefined): boolean | null {
  if (!key || typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? null : value === "1";
  } catch {
    return null;
  }
}

/**
 * An open/closed flag remembered on this device under `key` (not remembered
 * without one). Until the user toggles it (here or on an earlier visit) it
 * follows `defaultOpen`, including later changes, e.g. a notes panel that
 * opens once its saved note has loaded.
 */
export function usePersistedToggle(
  key: string | undefined,
  defaultOpen: boolean,
) {
  const storageKey = key ? `sabai.panel.${key}` : undefined;
  /** The user's choice; `null` until they make one. */
  const [choice, setChoice] = useState<boolean | null>(() => read(storageKey));
  const open = choice ?? defaultOpen;

  const toggle = useCallback(() => {
    const next = !open;
    setChoice(next);
    if (storageKey) {
      try {
        window.localStorage.setItem(storageKey, next ? "1" : "0");
      } catch {
        // Private mode or full storage: the choice just isn't remembered.
      }
    }
  }, [open, storageKey]);

  return [open, toggle] as const;
}
