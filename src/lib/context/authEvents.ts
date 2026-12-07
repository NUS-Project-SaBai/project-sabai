/**
 * "The server rejected this session": reported by the tRPC client for any
 * `UNAUTHORIZED` response and handled once by the session provider.
 *
 * A tiny module of its own so the tRPC client does not import the session
 * provider (or Supabase) to report it.
 */
const listeners = new Set<() => void>();

export function reportUnauthorized() {
  listeners.forEach((listener) => listener());
}

export function onUnauthorized(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
