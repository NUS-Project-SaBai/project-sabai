import { defineMachine } from "./machine";

/** The patient a registration just created, for the "Registered …" banner. */
export interface RegisteredPatient {
  id: number;
  name: string;
}

/**
 * The front desk's Scan Face flow.
 *
 *   matching (photo?) ──link (needs a photo)──▶ linking (photo)
 *        │  ▲                                     │ linked → matching, no photo
 *        │  └──────────── matchInstead ───────────┘
 *        └──register──▶ registering (photo?, lastCreated?)
 *                         registered → registering, no photo, lastCreated
 *
 * `linking` and `registering` are `busy` while their request (or the
 * duplicate-visit check before it) is in flight: retaking the photo and
 * leaving the mode are blocked, so the request's outcome always lands on the
 * screen that started it.
 *
 * Starting a visit from a match or Find patient is not part of this flow: it
 * lives on the page (`useStartVisit`) and does not depend on the photo, so it
 * never blocks the flow.
 */
export type ScanFaceState =
  | { kind: "matching"; photo: string | null }
  | { kind: "linking"; photo: string; busy: boolean }
  | {
      kind: "registering";
      photo: string | null;
      busy: boolean;
      /** The last patient registered here; cleared when the next attempt starts. */
      lastCreated: RegisteredPatient | null;
    };

export type ScanFaceEvent =
  /** The camera took a photo. */
  | { type: "captured"; photo: string }
  /** The photo was discarded to take another. */
  | { type: "retake" }
  /** "Link Existing Patient": attach the photo to a patient the search missed. */
  | { type: "link" }
  /** "Register New Patient". */
  | { type: "register" }
  /** "Match Instead": back to the face matches. */
  | { type: "matchInstead" }
  /** The mode's request (or its duplicate-visit check) started. */
  | { type: "requestStarted" }
  /** The request was cancelled or failed; the mode stays as it was. */
  | { type: "requestEnded" }
  /** The photo was linked to a patient (and a visit started). */
  | { type: "linked" }
  /** A patient was registered; `null` when the server returned no record. */
  | { type: "registered"; patient: RegisteredPatient | null };

export type ScanFaceMode = ScanFaceState["kind"];

export const scanFaceFlowMachine = defineMachine<ScanFaceState, ScanFaceEvent>({
  initial: { kind: "matching", photo: null },
  transition(state, event) {
    switch (state.kind) {
      case "matching":
        switch (event.type) {
          case "captured":
            return { kind: "matching", photo: event.photo };
          case "retake":
            return state.photo === null
              ? state
              : { kind: "matching", photo: null };
          case "link":
            return state.photo === null
              ? state
              : { kind: "linking", photo: state.photo, busy: false };
          case "register":
            return {
              kind: "registering",
              photo: state.photo,
              busy: false,
              lastCreated: null,
            };
          default:
            return state;
        }
      case "linking":
        if (state.busy) {
          switch (event.type) {
            case "requestEnded":
              return { ...state, busy: false };
            case "linked":
              return { kind: "matching", photo: null };
            default:
              return state;
          }
        }
        switch (event.type) {
          case "retake":
            return { kind: "matching", photo: null };
          case "matchInstead":
            return { kind: "matching", photo: state.photo };
          case "requestStarted":
            return { ...state, busy: true };
          default:
            return state;
        }
      case "registering":
        if (state.busy) {
          switch (event.type) {
            case "requestEnded":
              return { ...state, busy: false };
            case "registered":
              return {
                kind: "registering",
                photo: null,
                busy: false,
                lastCreated: event.patient,
              };
            default:
              return state;
          }
        }
        switch (event.type) {
          case "captured":
            return { ...state, photo: event.photo };
          case "retake":
            return state.photo === null ? state : { ...state, photo: null };
          case "matchInstead":
            return { kind: "matching", photo: state.photo };
          case "requestStarted":
            // Registering needs the photo; the banner is for the last attempt only.
            return state.photo === null
              ? state
              : { ...state, busy: true, lastCreated: null };
          default:
            return state;
        }
    }
  },
});

/** Whether a request is in flight, so the photo and mode are locked. */
export const isScanFaceBusy = (state: ScanFaceState): boolean =>
  state.kind !== "matching" && state.busy;
