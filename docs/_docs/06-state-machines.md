---
title: State Machines
excerpt: How behaviour with modes is written down, so it cannot drift into impossible states
permalink: /docs/state-machines/
---

Most bugs in a clinic app hide in modes: a dialog that can close while it
saves, a search that opens the patient from before the last keystroke, a
worklist that files a new arrival under "other patients". Each comes from the
same pattern: several loose flags (`isEditing`, `isSaving`, `selectedId`,
`isError`) that together mean "the mode", where nothing stops a combination
that makes no sense.

So any behaviour with modes is written as an **explicit state machine**:
one closed set of states, one closed set of events, one pure function between
them. No library: TypeScript unions and `useReducer`.

## 1. The shape

```ts
import { defineMachine } from "@/lib/machines/machine";

// States: a discriminated union. Data lives on the state it belongs to.
export type UploadState =
  | { kind: "picking"; files: File[] }
  | { kind: "uploading"; files: File[] }
  | { kind: "failed"; files: File[]; failed: File[] };

// Events: what happened, in the past tense or as a user action.
export type UploadEvent =
  | { type: "add"; files: File[] }
  | { type: "start" }
  | { type: "settled"; failed: File[] };

export const uploadMachine = defineMachine<UploadState, UploadEvent>({
  initial: { kind: "picking", files: [] },
  transition(state, event) {
    switch (state.kind) {
      case "picking":
        if (event.type === "add") return { ...state, files: [...state.files, ...event.files] };
        if (event.type === "start" && state.files.length) return { kind: "uploading", files: state.files };
        return state;
      // ...
    }
  },
});

// Selectors answer the UI's questions from the state, never from flags.
export const canClose = (s: UploadState) => s.kind !== "uploading";
```

In a component: `const [state, send] = useMachine(uploadMachine)`. The
component runs the side effects (requests, toasts, navigation) and reports
their outcome back as events (`send({ type: "settled", failed })`).

## 2. Rules

- **Closed and discriminated.** States are a union keyed by `kind` (or
  `status`/`phase` where that reads better); events by `type`. Use `switch`
  so TypeScript checks every state is handled.
- **Impossible states are unwritable.** "Open with no item" or "saving while
  idle" must not type-check: put the item on the `open` variant, not next to
  a boolean.
- **Pure and total.** `transition` never throws or calls out. An event that
  does not apply returns the **same state object**, so `next === state` means
  "ignored" (tests rely on it).
- **Derive, don't sync.** Never copy one state into another with an effect.
  Compute it (`queryView`, selectors) during render.
- **Busy means busy.** A state that is waiting for the server says what may
  happen meanwhile (`canClose`, `canCancel`, `canSubmit`). Leaving, closing,
  switching or submitting again during a request is blocked or explicitly
  handled, so success toasts and cache updates are never lost to an unmount.
- **Mutation callbacks that must run live on the hook** (`useMutation({ onSuccess })`),
  not on the call (`mutate(x, { onSuccess })`): TanStack Query drops per-call
  callbacks when the component unmounts.
- **Tested as a table.** Every machine has a unit test that walks its states
  with `runMachine` and checks ignored events return the same state.

## 3. Where things live

| What | Where |
| --- | --- |
| Contract: `defineMachine`, `useMachine`, `runMachine` | `src/lib/machines/machine.ts` |
| UI machines (a screen or component's modes) | `src/lib/machines/<name>.ts`, tests in `src/__tests__/lib/machines/` |
| Query view (`pending`/`error`/`empty`/`ready` + stale refresh) | `src/lib/machines/queryView.ts`, rendered by `QueryStateView` with `query` |
| Domain lifecycles (stock, orders, referrals): which status may follow which, enforced by the routers and read by the UI | `src/lib/domain/<entity>.ts` |
| Pure flow already in this style | `src/lib/utils/snellenGuide.ts` |

## 4. Query views

Render queries with `<QueryStateView query={query} ...>{(data) => ...}</QueryStateView>`
or derive with `queryView(query)`. Do not branch on `isLoading`/`isError` by
hand. The view keeps loaded data on screen when a background refresh fails
(with a "Couldn't refresh" notice), and never shows a failed load as "empty"
or "not found".

## 5. Inventory

Every machine in the app. Add a row when you add one.

| Machine | File | States |
| --- | --- | --- |
| Snellen chart guide | `src/lib/utils/snellenGuide.ts` | setup → acuity → (fingers → hand → light) → pinhole → review, per eye |
| Query view | `src/lib/machines/queryView.ts` | pending, error, empty, ready (± refresh error) |
