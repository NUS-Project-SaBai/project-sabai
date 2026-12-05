"use client";

import { FaWindowClose } from "react-icons/fa";
import { ReactNode, useEffect, useId, useRef } from "react";
import clsx from "clsx";
import { Button } from "@/components/interactive/Button/Button";

export interface ModalProps {
  children: ReactNode;
  onClose?: () => void;
  /**
   * Optional header title. When provided, the modal renders a titled header
   * with a "Close" button (and an "or press Esc" hint) instead of bare corner cross.
   */
  title?: string;
  /**
   * Optional Tailwind max-width class controlling the modal's width.
   * Defaults to `max-w-md`.
   */
  maxWidthClassName?: string;
}

/** Elements that can receive keyboard focus while the modal is open. */
const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/**
 * A modal dialog that renders a centred modal with a backdrop. When a `title`
 * is given, it shows a titled header with a Close button; otherwise it shows a
 * close cross in the top right corner.
 *
 * While open the dialog traps Tab focus, closes on Escape and restores focus to
 * the element that opened it when it unmounts.
 * @param {ReactNode} children - The contents of the modal
 * @param {() => void} [onClose=()=>{}] - The function that runs when the Modal is closed or cancelled
 * @param {string} [title] - Optional header title; enables the header + Close button layout
 */
export default function Modal({
  children,
  onClose = () => {},
  title,
  maxWidthClassName = "max-w-md",
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    // Remember the trigger so focus can return there once the modal closes.
    const previouslyFocused = document.activeElement as HTMLElement | null;

    const frame = requestAnimationFrame(() => {
      if (!dialog.isConnected) return;
      if (!dialog.open) dialog.showModal();
      // The container is programmatically focusable (tabIndex={-1}); focusing
      // it gives screen readers the dialog name before the first control.
      dialog.focus();
    });

    return () => {
      cancelAnimationFrame(frame);
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, []);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === "Escape") {
      // Handle Escape ourselves so the native cancel event cannot also fire
      // onClose and close the dialog twice.
      event.preventDefault();
      onClose();
      return;
    }

    if (event.key !== "Tab") return;

    const dialog = dialogRef.current;
    if (!dialog) return;

    const focusable = Array.from(
      dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
    );
    if (focusable.length === 0) {
      event.preventDefault();
      dialog.focus();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;

    if (event.shiftKey) {
      // Wrap backwards from the first control, or when the container itself
      // has focus, so Shift+Tab cannot escape into the page behind.
      if (active === first || active === dialog || !dialog.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      tabIndex={-1}
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      aria-label={title ? undefined : "Dialog"}
      onKeyDown={handleKeyDown}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={onClose}
      className={clsx(
        "inset-0 bg-white rounded-xl shadow-xl p-6 w-full fixed flex min-h-60 flex-col justify-between self-center justify-self-center backdrop:fixed backdrop:inset-0 backdrop:bg-black/50",
        maxWidthClassName,
      )}
    >
      {title ? (
        <div className="flex items-start justify-between gap-4 -mx-6 mb-4 px-6 pb-4 border-b border-slate-100">
          <h2
            id={titleId}
            className="flex items-center min-h-10 text-2xl font-bold tracking-tight text-slate-900"
          >
            {title}
          </h2>
          <div className="flex flex-col items-end shrink-0">
            <div className="w-28 flex items-end justify-end">
              <Button
                title="Close"
                aria-label="Close"
                colour="red"
                onClick={() => onClose()}
              />
            </div>
            <span className="mt-1 text-xs text-slate-400">or press Esc</span>
          </div>
        </div>
      ) : (
        <button
          type="button"
          aria-label="Close"
          onClick={() => {
            onClose();
          }}
          className="absolute top-4 right-4"
        >
          <FaWindowClose className="text-red-500 text-2xl hover:text-red-700" />
        </button>
      )}
      {children}
    </dialog>
  );
}
