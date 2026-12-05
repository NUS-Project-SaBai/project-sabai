"use client";

import { FaWindowClose } from "react-icons/fa";
import { ReactNode } from "react";
import { cn } from "cn";
import { Button } from "@/components/interactive/Button/Button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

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

/**
 * A modal dialog that renders a centred modal with a backdrop. When a `title`
 * is given, it shows a titled header with a Close button; otherwise it shows a
 * close cross in the top right corner.
 *
 * Radix owns the dialog behaviour: Tab focus is trapped, Escape and backdrop
 * clicks dismiss the dialog, body scroll is locked and focus returns to the
 * trigger when the dialog closes.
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
  // Callers conditionally render <Modal>, so it is always mounted open.
  const open = true;

  // The shadcn content is `sm:max-w-sm`; mirror the chosen max width at `sm`
  // so a custom `max-w-*` also wins on tablets and desktops.
  const responsiveMaxWidth = maxWidthClassName
    .split(/\s+/)
    .filter((className) => className.startsWith("max-w-"))
    .map((className) => `sm:${className}`)
    .join(" ");

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className={cn(
          // Viewport-constrained panel: only the body scrolls on small screens.
          "flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden rounded-xl bg-white p-6 text-slate-900 shadow-xl",
          maxWidthClassName,
          responsiveMaxWidth,
        )}
      >
        {title ? (
          <DialogHeader className="-mx-6 mb-4 flex shrink-0 flex-row items-start justify-between gap-4 border-b border-slate-100 px-6 pb-4">
            <DialogTitle className="flex min-h-10 items-center text-2xl font-bold tracking-tight text-slate-900">
              {title}
            </DialogTitle>
            <div className="flex shrink-0 flex-col items-end">
              <div className="flex w-28 items-end justify-end">
                <Button
                  title="Close"
                  aria-label="Close"
                  colour="red"
                  onClick={() => onClose()}
                />
              </div>
              <span className="mt-1 text-xs text-slate-400">or press Esc</span>
            </div>
          </DialogHeader>
        ) : (
          <>
            <DialogTitle className="sr-only">Dialog</DialogTitle>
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
          </>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </DialogContent>
    </Dialog>
  );
}
