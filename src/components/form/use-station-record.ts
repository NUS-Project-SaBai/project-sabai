"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useSelector } from "@tanstack/react-form";
import toast from "react-hot-toast";
import {
  fieldsEditedSince,
  sameFormValue,
  stationRecordInitial,
  stationRecordTransition,
  type StationRecordEvent,
  type StationRecordState,
} from "@/lib/machines/stationRecord";
import {
  mapTRPCErrorToUserMessage,
  type TRPCErrorMessageContext,
} from "@/lib/utils/trpc-errors";

/** The parts of a TanStack form the save cycle uses. */
export interface StationFormApi<V> {
  state: { values: V };
  store: {
    get: () => { values: V };
    subscribe: (listener: (state: { values: V }) => void) => {
      unsubscribe: () => void;
    };
  };
  reset: (values: V) => void;
  setFieldValue: (field: never, value: never) => void;
}

export interface StationRecordOptions<R, V, S> {
  /** The record as loaded by its query (`null`: nothing saved yet). */
  loaded: R | null;
  /** The form's values for a record (`null`: a blank form). */
  toFormValues: (record: R | null) => V;
  /** What the form holds after a save; default: the saved record itself. */
  toRecord?: (saved: S) => R | null;
  /** Cache updates and the success toast. Runs even if the form unmounted. */
  onSaved: (saved: S, submitted: V) => void;
  /** Error toast unless the server sent a user-facing message. */
  errorMessage: string;
  /** Per-code copy for the error toast (see `mapTRPCErrorToUserMessage`). */
  errorMessages?: TRPCErrorMessageContext["messages"];
  /** Shown instead when a create hits CONFLICT (someone else saved first). */
  conflictMessage?: string;
  /**
   * Refetches the record after a failed create: someone else may have
   * created it, so the next save updates theirs instead of failing again.
   */
  reload?: () => void;
}

const errorCode = (error: unknown) =>
  (error as { data?: { code?: unknown } } | null)?.data?.code;

/**
 * The save cycle of a station record form, as the `stationRecord` machine
 * (`src/lib/machines/stationRecord.ts`).
 *
 * Wire both mutations with `mutationOptions` (hook-level callbacks, so the
 * toast and cache update still run if the form unmounts mid-save) and submit
 * through `submit`, which ignores a second save while one is in flight and
 * skips a save with nothing changed. After a save the form is reset to what
 * was saved, except fields typed into while the save was in flight: those
 * keep their text and show as unsaved changes.
 */
export function useStationRecord<R, V extends object, S = R>(
  options: StationRecordOptions<R, V, S>,
) {
  const [state, setState] = useState<StationRecordState<R, V>>(() =>
    stationRecordInitial(options.loaded),
  );
  // Mirrors `state` so two submits in the same tick see the first one.
  const stateRef = useRef(state);
  const formRef = useRef<StationFormApi<V> | null>(null);

  const send = useCallback((event: StationRecordEvent<R, V>) => {
    const next = stationRecordTransition(stateRef.current, event);
    if (next !== stateRef.current) {
      stateRef.current = next;
      setState(next);
    }
    return next;
  }, []);

  // The query is a store outside this machine: a newer copy of the record
  // (refetch, cache update, a reload after a conflict) arrives as an event.
  // Before paint, so the form never shows defaults from the older copy.
  const { loaded } = options;
  useLayoutEffect(() => {
    send({ type: "loaded", record: loaded });
  }, [loaded, send]);

  const mutationOptions = {
    onSuccess: (saved: S) => {
      const before = stateRef.current;
      const record = options.toRecord
        ? options.toRecord(saved)
        : (saved as unknown as R);
      send({ type: "saved", record });
      if (before.phase !== "saving") return;
      options.onSaved(saved, before.submitted);

      const form = formRef.current;
      if (!form) return;
      const current = form.state.values;
      form.reset(options.toFormValues(record));
      for (const key of fieldsEditedSince(before.submitted, current)) {
        form.setFieldValue(key as never, current[key] as never);
      }
    },
    onError: (error: unknown) => {
      // loggerLink only logs in development; this is the production trace.
      console.error(error);
      const before = stateRef.current;
      send({ type: "failed", error });
      const wasCreate = before.phase === "saving" && before.mode === "create";
      toast.error(
        wasCreate && options.conflictMessage && errorCode(error) === "CONFLICT"
          ? options.conflictMessage
          : mapTRPCErrorToUserMessage(error, {
              fallback: options.errorMessage,
              messages: options.errorMessages,
            }),
      );
      if (wasCreate) options.reload?.();
    },
  };

  /**
   * Starts a save of `values` unless one is in flight or nothing changed
   * from `baseline`. `save` runs the create or update for `record`.
   */
  function submit({
    form,
    values,
    baseline,
    save,
  }: {
    form: StationFormApi<V>;
    values: V;
    baseline: V;
    save: (record: R | null) => void;
  }) {
    if (stateRef.current.phase === "saving") return;
    if (sameFormValue(values, baseline)) {
      toast("No form field changed!");
      return;
    }
    const next = send({ type: "submit", values });
    if (next.phase !== "saving") return;
    formRef.current = form;
    save(next.record);
  }

  return {
    state,
    /** The record the form edits (`null`: saving creates it). */
    record: state.record,
    saving: state.phase === "saving",
    /** For the save bar. */
    status: state.phase,
    /** Read at call time, e.g. by a guard deciding whether to leave. */
    isSaving: () => stateRef.current.phase === "saving",
    mutationOptions,
    submit,
  };
}

/**
 * Whether the form differs from `baseline` (the saved values). Unlike
 * TanStack's `isDirty`, putting a value back makes the form clean again.
 */
export function useFormChanged<V>(form: StationFormApi<V>, baseline: V) {
  return useSelector(
    form.store,
    (state) => !sameFormValue(state.values, baseline),
  );
}
