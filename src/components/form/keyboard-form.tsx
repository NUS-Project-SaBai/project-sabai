"use client";

import { useEffect, useRef } from "react";

const SKIPPED_INPUT_TYPES = new Set([
  "submit",
  "button",
  "reset",
  "image",
  "checkbox",
  "radio",
  "file",
  "color",
]);

const FOCUSABLE_FIELDS =
  'input, select, textarea, button[role="radio"], button[role="combobox"], button[role="checkbox"]';

/** Fields Enter can land on, in DOM order: enabled, shown, one per radio group. */
function navigableFields(form: HTMLFormElement): HTMLElement[] {
  const seenRadioGroups = new Set<string>();
  return Array.from(
    form.querySelectorAll<HTMLElement>(FOCUSABLE_FIELDS),
  ).filter((element) => {
    if (element.matches(":disabled") || element.tabIndex < 0) return false;
    if (element.closest("[hidden], [inert]")) return false;
    if (element instanceof HTMLInputElement && element.type === "hidden")
      return false;
    if (element instanceof HTMLInputElement && element.type === "radio") {
      // Land on a group's checked radio, or its first one if none is.
      if (seenRadioGroups.has(element.name)) return false;
      const checked = Array.from(
        form.querySelectorAll<HTMLInputElement>('input[type="radio"]:checked'),
      ).find((radio) => radio.name === element.name);
      if (checked && checked !== element) return false;
      seenRadioGroups.add(element.name);
    }
    return true;
  });
}

/**
 * Enter in a text or number input moves to the next field (Shift+Enter to
 * the previous one) instead of submitting a half-filled form.
 */
export function enterMovesToNextField(
  event: React.KeyboardEvent<HTMLFormElement>,
) {
  if (event.key !== "Enter") return;
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) return;
  // Portalled content (dialogs) bubbles React events through this form.
  if (!event.currentTarget.contains(target)) return;
  if (SKIPPED_INPUT_TYPES.has(target.type)) return;
  if (
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.nativeEvent.isComposing
  )
    return;
  event.preventDefault();

  const fields = navigableFields(event.currentTarget);
  const next = fields[fields.indexOf(target) + (event.shiftKey ? -1 : 1)];
  next?.focus();
  if (next instanceof HTMLInputElement && !SKIPPED_INPUT_TYPES.has(next.type)) {
    next.select();
  }
}

/**
 * Ctrl/⌘+S submits `form` when focus is inside it, or when focus is outside
 * every form and no dialog it isn't part of is open. A busy form (saving)
 * swallows the shortcut so a second press cannot save twice.
 */
function useSaveShortcut(formRef: React.RefObject<HTMLFormElement | null>) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey)
        return;
      if (event.key.toLowerCase() !== "s") return;
      const form = formRef.current;
      if (!form) return;

      const active = document.activeElement;
      const activeForm =
        active instanceof Element ? active.closest("form") : null;
      if (activeForm && activeForm !== form) return;
      if (!activeForm) {
        const dialogs = document.querySelectorAll('[role="dialog"]');
        if (Array.from(dialogs).some((dialog) => !dialog.contains(form)))
          return;
      }

      event.preventDefault();
      if (form.dataset.busy === "true") return;
      form.requestSubmit();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [formRef]);
}

/**
 * The `<form>` element for station forms: Ctrl/⌘+S saves, Enter moves to the
 * next field, and validation is left to the form's schema (`noValidate`).
 * `onSubmit` runs with the default submit already prevented.
 */
export function KeyboardForm({
  onSubmit,
  enterMovesToNext = true,
  busy = false,
  children,
  ...props
}: Omit<React.ComponentProps<"form">, "onSubmit" | "ref"> & {
  onSubmit: () => void;
  /** Off for small dialogs, where Enter submitting is expected. */
  enterMovesToNext?: boolean;
  /** A save is in flight: Ctrl/⌘+S and submits are ignored until it ends. */
  busy?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  useSaveShortcut(formRef);

  return (
    <form
      noValidate
      {...props}
      ref={formRef}
      aria-busy={busy || undefined}
      data-busy={busy || undefined}
      onSubmit={(event) => {
        event.preventDefault();
        // Portalled dialogs bubble React events through their parent form.
        event.stopPropagation();
        if (busy) return;
        onSubmit();
      }}
      onKeyDown={(event) => {
        if (enterMovesToNext) enterMovesToNextField(event);
        props.onKeyDown?.(event);
      }}
    >
      {children}
    </form>
  );
}
