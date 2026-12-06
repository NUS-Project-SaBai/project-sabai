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
 * without one). Falls back to `defaultOpen` until the user toggles it.
 */
export function usePersistedToggle(
  key: string | undefined,
  defaultOpen: boolean,
) {
  const storageKey = key ? `sabai.panel.${key}` : undefined;
  const [open, setOpen] = useState(() => read(storageKey) ?? defaultOpen);

  const toggle = useCallback(() => {
    setOpen((current) => {
      const next = !current;
      if (storageKey) {
        try {
          window.localStorage.setItem(storageKey, next ? "1" : "0");
        } catch {
          // Private mode or full storage: the choice just isn't remembered.
        }
      }
      return next;
    });
  }, [storageKey]);

  return [open, toggle] as const;
}
