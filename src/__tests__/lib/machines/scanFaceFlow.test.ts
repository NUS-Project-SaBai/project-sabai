import { runMachine } from "@/lib/machines/machine";
import {
  isScanFaceBusy,
  scanFaceFlowMachine,
  type ScanFaceEvent,
  type ScanFaceState,
} from "@/lib/machines/scanFaceFlow";

const PHOTO = "data:image/jpeg;base64,a";
const NEXT = "data:image/jpeg;base64,b";
const ADA = { id: 12, name: "Ada" };

const matching = (photo: string | null = PHOTO): ScanFaceState => ({
  kind: "matching",
  photo,
});
const linking = (busy = false): ScanFaceState => ({
  kind: "linking",
  photo: PHOTO,
  busy,
});
const registering = (
  photo: string | null = PHOTO,
  busy = false,
  lastCreated: typeof ADA | null = null,
): ScanFaceState => ({ kind: "registering", photo, busy, lastCreated });

describe("scanFaceFlowMachine", () => {
  it.each<[string, ScanFaceState, ScanFaceEvent[], ScanFaceState]>([
    [
      "capture while matching",
      matching(null),
      [{ type: "captured", photo: PHOTO }],
      matching(),
    ],
    ["retake while matching", matching(), [{ type: "retake" }], matching(null)],
    ["link a photo", matching(), [{ type: "link" }], linking()],
    [
      "register with a photo",
      matching(),
      [{ type: "register" }],
      registering(),
    ],
    [
      "register without a photo",
      matching(null),
      [{ type: "register" }],
      registering(null),
    ],
    ["start linking", linking(), [{ type: "requestStarted" }], linking(true)],
    ["linked", linking(true), [{ type: "linked" }], matching(null)],
    [
      "link failed or cancelled",
      linking(true),
      [{ type: "requestEnded" }],
      linking(),
    ],
    ["retake while linking", linking(), [{ type: "retake" }], matching(null)],
    [
      "match instead of linking",
      linking(),
      [{ type: "matchInstead" }],
      matching(),
    ],
    [
      "capture while registering",
      registering(null),
      [{ type: "captured", photo: NEXT }],
      registering(NEXT),
    ],
    [
      "retake while registering",
      registering(),
      [{ type: "retake" }],
      registering(null),
    ],
    [
      "start registering clears the banner",
      registering(PHOTO, false, ADA),
      [{ type: "requestStarted" }],
      registering(PHOTO, true, null),
    ],
    [
      "registered",
      registering(PHOTO, true),
      [{ type: "registered", patient: ADA }],
      registering(null, false, ADA),
    ],
    [
      "registration failed",
      registering(PHOTO, true),
      [{ type: "requestEnded" }],
      registering(PHOTO, false),
    ],
    [
      "match instead of registering",
      registering(),
      [{ type: "matchInstead" }],
      matching(),
    ],
  ])("%s", (_name, from, events, to) => {
    expect(runMachine(scanFaceFlowMachine, events, from)).toEqual(to);
  });

  it.each<[string, ScanFaceState, ScanFaceEvent]>([
    ["link without a photo", matching(null), { type: "link" }],
    ["retake with no photo", matching(null), { type: "retake" }],
    ["linked while matching", matching(), { type: "linked" }],
    ["retake while linking is busy", linking(true), { type: "retake" }],
    [
      "match instead while linking is busy",
      linking(true),
      { type: "matchInstead" },
    ],
    ["start a second link", linking(true), { type: "requestStarted" }],
    ["linked before it started", linking(), { type: "linked" }],
    ["capture while linking", linking(), { type: "captured", photo: NEXT }],
    [
      "retake while registering is busy",
      registering(PHOTO, true),
      { type: "retake" },
    ],
    [
      "match instead while registering is busy",
      registering(PHOTO, true),
      { type: "matchInstead" },
    ],
    [
      "capture while registering is busy",
      registering(PHOTO, true),
      { type: "captured", photo: NEXT },
    ],
    ["register without a photo", registering(null), { type: "requestStarted" }],
    [
      "registered before it started",
      registering(),
      { type: "registered", patient: ADA },
    ],
  ])("ignores: %s", (_name, from, event) => {
    expect(scanFaceFlowMachine.transition(from, event)).toBe(from);
  });

  it("is busy only while a link or registration is in flight", () => {
    expect(isScanFaceBusy(matching())).toBe(false);
    expect(isScanFaceBusy(linking())).toBe(false);
    expect(isScanFaceBusy(linking(true))).toBe(true);
    expect(isScanFaceBusy(registering(PHOTO, true))).toBe(true);
  });
});
