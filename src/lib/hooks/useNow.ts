import { useEffect, useState } from "react";

/**
 * The current time, ticking every `intervalMs` (a minute by default), so
 * anything classified by "how long ago" moves on while the screen is open.
 */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}
