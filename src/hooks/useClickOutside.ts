import { useEffect, useRef } from "react";

export function useClickOutside<T extends HTMLElement>(handler: () => void) {
  const ref = useRef<T>(null);
  const savedHandler = useRef(handler);

  // Keep the latest handler in a ref so we don't need to depend on it in the effect
  useEffect(() => {
    savedHandler.current = handler;
  }, [handler]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        savedHandler.current();
      }
    };

    // Escape is the keyboard equivalent of clicking outside: it dismisses the
    // open dropdown/menu without needing a pointer.
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        savedHandler.current();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return ref;
}
