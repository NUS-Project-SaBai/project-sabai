"use client";

import { ReactNode } from "react";
import { XIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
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
   * False while the dialog's action is running (e.g. saving): Esc, a click
   * outside and the close button do nothing, so the result is never lost to
   * an unmount. Default true.
   */
  canClose?: boolean;
  /** Shows a header with the title and a close button. */
  title?: string;
  maxWidthClassName?: string;
}

/** A dialog that is open while mounted; render it conditionally. */
export default function Modal({
  children,
  onClose = () => {},
  canClose = true,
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
        if (!nextOpen && canClose) onClose();
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={canClose}
        className={cn(
          // Only the body scrolls when the panel outgrows the viewport.
          "flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden bg-card p-0 text-foreground shadow-xl",
          maxWidthClassName,
          responsiveMaxWidth,
        )}
      >
        {title ? (
          <DialogHeader className="shrink-0 border-b border-band-border bg-band py-2.5 pr-12 pl-4 text-left">
            <DialogTitle className="text-base font-bold text-balance text-chrome">
              {title}
            </DialogTitle>
          </DialogHeader>
        ) : (
          <DialogTitle className="sr-only">Dialog</DialogTitle>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
          {children}
        </div>
        {canClose ? null : (
          // Same place as the dialog's close button, shown disabled.
          <Button
            variant="ghost"
            size="icon-sm"
            className="absolute top-2 right-2 size-11"
            disabled
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
