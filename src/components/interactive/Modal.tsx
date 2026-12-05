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
  /** Shows a header with the title and a close button. */
  title?: string;
  maxWidthClassName?: string;
}

/** A dialog that is open while mounted; render it conditionally. */
export default function Modal({
  children,
  onClose = () => {},
  title,
  maxWidthClassName = "max-w-md",
}: ModalProps) {
  // DialogContent sets `sm:max-w-sm`; repeat the max width at `sm` to win.
  const responsiveMaxWidth = maxWidthClassName
    .split(/\s+/)
    .filter((className) => className.startsWith("max-w-"))
    .map((className) => `sm:${className}`)
    .join(" ");

  return (
    <Dialog
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className={cn(
          // Only the body scrolls when the panel outgrows the viewport.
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
