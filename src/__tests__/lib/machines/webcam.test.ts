import { runMachine } from "@/lib/machines/machine";
import {
  initialWebcamState,
  restorablePhoto,
  webcamMachine,
  type WebcamEvent,
  type WebcamState,
} from "@/lib/machines/webcam";

const PHOTO = "data:image/jpeg;base64,a";
const OLD = "https://example.com/old.jpg";
const off: WebcamState = { kind: "off" };
const preview: WebcamState = { kind: "preview" };
const live = (previous: string | null = null): WebcamState => ({
  kind: "live",
  previous,
  captureFailed: false,
});
const error = (previous: string | null = null): WebcamState => ({
  kind: "error",
  previous,
});

describe("webcamMachine", () => {
  it("starts from the photo it is given, without the camera when there is one", () => {
    expect(initialWebcamState(OLD, true)).toEqual(preview);
    expect(initialWebcamState(null, true)).toEqual(live());
    expect(initialWebcamState(null, false)).toEqual(off);
  });

  it.each<[string, WebcamState, WebcamEvent[], WebcamState]>([
    ["take photo", off, [{ type: "takePhoto" }], live()],
    [
      "capture",
      live(),
      [{ type: "photoChanged", photo: PHOTO, autoStart: true }],
      preview,
    ],
    [
      "retake keeps the old photo",
      preview,
      [{ type: "retake", photo: OLD }],
      live(OLD),
    ],
    ["cancel a retake", live(OLD), [{ type: "cancel" }], preview],
    [
      "no frame yet",
      live(),
      [{ type: "captureFailed" }],
      { ...live(), captureFailed: true } as WebcamState,
    ],
    ["camera denied", live(OLD), [{ type: "cameraError" }], error(OLD)],
    ["retry the camera", error(OLD), [{ type: "retry" }], live(OLD)],
    ["cancel from an error", error(OLD), [{ type: "cancel" }], preview],
    [
      "photo cleared by the parent (auto start)",
      preview,
      [{ type: "photoChanged", photo: null, autoStart: true }],
      live(),
    ],
    [
      "photo cleared by the parent (no auto start)",
      preview,
      [{ type: "photoChanged", photo: null, autoStart: false }],
      off,
    ],
    [
      "photo set by the parent",
      off,
      [{ type: "photoChanged", photo: OLD, autoStart: false }],
      preview,
    ],
  ])("%s", (_name, from, events, to) => {
    expect(runMachine(webcamMachine, events, from)).toEqual(to);
  });

  it.each<[string, WebcamState, WebcamEvent]>([
    ["cancel with nothing to go back to", live(), { type: "cancel" }],
    ["retake with the camera on", live(), { type: "retake", photo: PHOTO }],
    [
      "photo cleared while live (a retake)",
      live(OLD),
      { type: "photoChanged", photo: null, autoStart: true },
    ],
    ["take photo in preview", preview, { type: "takePhoto" }],
    ["retry when the camera works", live(), { type: "retry" }],
    ["error while off", off, { type: "cameraError" }],
  ])("ignores: %s", (_name, from, event) => {
    expect(webcamMachine.transition(from, event)).toBe(from);
  });

  it("offers the replaced photo back only while retaking", () => {
    expect(restorablePhoto(live(OLD))).toBe(OLD);
    expect(restorablePhoto(error(OLD))).toBe(OLD);
    expect(restorablePhoto(preview)).toBeNull();
  });
});
