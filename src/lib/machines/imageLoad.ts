import { defineMachine } from "@/lib/machines/machine";

/**
 * Loading an image to draw (the growth chart background).
 *
 * ```
 * loading ──loaded──▶ loaded
 *    │  ▲               │ (a later draw of the same attempt fails)
 * failed ──retry──▶ loading (attempt + 1)
 * ```
 *
 * Outcomes carry the attempt they belong to, so a late answer from an
 * earlier attempt cannot overwrite the current one. `retry` is the only way
 * out of `failed`: the screen offers it instead of staying broken.
 */
export type ImageLoadState = {
  status: "loading" | "loaded" | "failed";
  /** Bumped by every retry; also a cache key for the image request. */
  attempt: number;
};

export type ImageLoadEvent =
  | { type: "loaded"; attempt: number }
  | { type: "failed"; attempt: number }
  | { type: "retry" };

export const imageLoadMachine = defineMachine<ImageLoadState, ImageLoadEvent>({
  initial: { status: "loading", attempt: 0 },
  transition(state, event) {
    switch (event.type) {
      case "loaded":
      case "failed": {
        const status = event.type;
        if (event.attempt !== state.attempt || state.status === status)
          return state;
        return { status, attempt: state.attempt };
      }
      case "retry":
        return state.status === "failed"
          ? { status: "loading", attempt: state.attempt + 1 }
          : state;
    }
  },
});
