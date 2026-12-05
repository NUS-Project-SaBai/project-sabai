"use client";

import { ReactNode } from "react";
import { cn } from "cn";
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
   * Optional header title. When provided, the modal renders a DialogHeader
   * with the title and shadcn's built-in close button.
   */
  title?: string;
  /**
   * Optional Tailwind max-width class controlling the modal's width.
   * Defaults to `max-w-md`.
   */
  maxWidthClassName?: string;
}

/**
 * A modal dialog that renders a centred panel with a backdrop. Titled modals
 * show a DialogHeader and the shadcn close button; untitled modals keep an
 * sr-only title so the dialog still has an accessible name.
 *
 * Radix owns the dialog behaviour: Tab focus is trapped, Escape and backdrop
 * clicks dismiss the dialog, body scroll is locked and focus returns to the
 * trigger when the dialog closes.
 * @param {ReactNode} children - The contents of the modal
 * @param {() => void} [onClose=()=>{}] - The function that runs when the Modal is closed or cancelled
 * @param {string} [title] - Optional header title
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
        aria-describedby={undefined}
        className={cn(
          // Viewport-constrained panel: only the body scrolls on small screens.
          "flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden rounded-xl bg-background p-4 text-foreground shadow-xl sm:p-6",
          maxWidthClassName,
          responsiveMaxWidth,
        )}
      >
        {title ? (
          <DialogHeader className="mb-4 shrink-0 pr-12 text-left">
            <DialogTitle className="text-lg font-semibold tracking-tight text-balance sm:text-xl">
              {title}
            </DialogTitle>
          </DialogHeader>
        ) : (
          <DialogTitle className="sr-only">Dialog</DialogTitle>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}
