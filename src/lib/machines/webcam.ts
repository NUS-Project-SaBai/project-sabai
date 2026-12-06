import { defineMachine } from "./machine";

/**
 * The camera of a photo field. The photo itself belongs to the parent (the
 * `imageDetails` prop); this machine only decides what the field shows.
 *
 *   off ─takePhoto─▶ live ─photoChanged(photo)─▶ preview ─retake─▶ live (previous)
 *                     │ └captureFailed (no frame yet): stays live, says so
 *                     └cameraError─▶ error ─retry─▶ live
 *   live/error ─cancel (only with a previous photo)─▶ preview
 *
 * - `off`: no photo and the camera is not running (an optional photo, so the
 *   camera never starts, or asks for permission, until "Take Photo").
 * - `live`: the camera is running. `previous` is the photo a retake replaced,
 *   so Cancel can put it back.
 * - `preview`: the parent has a photo; it is shown with "Retake Photo".
 * - `error`: the camera could not start (permission denied, no camera).
 *
 * `photoChanged` reports a new `imageDetails` from the parent (a capture, an
 * undo, or the parent clearing it after a save).
 */
export type WebcamState =
  | { kind: "off" }
  | { kind: "live"; previous: string | null; captureFailed: boolean }
  | { kind: "preview" }
  | { kind: "error"; previous: string | null };

export type WebcamEvent =
  | { type: "takePhoto" }
  | { type: "retake"; photo: string }
  | { type: "cancel" }
  | { type: "captureFailed" }
  | { type: "cameraError" }
  | { type: "retry" }
  /** `autoStart`: whether a field with no photo shows the camera straight away. */
  | { type: "photoChanged"; photo: string | null; autoStart: boolean };

/** Where a field starts: its photo if it has one, else the camera or "Take Photo". */
export function initialWebcamState(
  photo: string | null,
  autoStart: boolean,
): WebcamState {
  if (photo !== null) return { kind: "preview" };
  return autoStart ? live(null) : { kind: "off" };
}

const live = (previous: string | null): WebcamState => ({
  kind: "live",
  previous,
  captureFailed: false,
});

export const webcamMachine = defineMachine<WebcamState, WebcamEvent>({
  initial: { kind: "off" },
  transition(state, event) {
    switch (state.kind) {
      case "off":
        if (event.type === "takePhoto") return live(null);
        if (event.type === "photoChanged" && event.photo !== null) {
          return { kind: "preview" };
        }
        return state;
      case "preview":
        if (event.type === "retake") return live(event.photo);
        if (event.type === "photoChanged" && event.photo === null) {
          return initialWebcamState(null, event.autoStart);
        }
        return state;
      case "live":
        switch (event.type) {
          case "photoChanged":
            return event.photo === null ? state : { kind: "preview" };
          case "captureFailed":
            return state.captureFailed
              ? state
              : { ...state, captureFailed: true };
          case "cameraError":
            return { kind: "error", previous: state.previous };
          case "cancel":
            return state.previous === null ? state : { kind: "preview" };
          default:
            return state;
        }
      case "error":
        switch (event.type) {
          case "retry":
            return live(state.previous);
          case "cancel":
            return state.previous === null ? state : { kind: "preview" };
          case "photoChanged":
            return event.photo === null ? state : { kind: "preview" };
          default:
            return state;
        }
    }
  },
});

/** The photo Cancel would restore, if any. */
export const restorablePhoto = (state: WebcamState): string | null =>
  state.kind === "live" || state.kind === "error" ? state.previous : null;
