"use client";

import { Save } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { SaveStatus } from "@/lib/machines/stationRecord";

/**
 * A form's action bar. It sticks to the bottom of the viewport so Save is
 * always one tap away; on phones it runs edge to edge and its buttons share
 * the full width. Wide screens with a mouse also show the Ctrl/⌘+S hint.
 */
export function SaveBar({
  dirty = false,
  status = "idle",
  className,
  children,
}: {
  /** Shows "Unsaved changes". */
  dirty?: boolean;
  /**
   * The last save (from `useStationRecord`): "Saving…" while in flight, and
   * a lasting "Not saved" after a failure until the next save.
   */
  status?: SaveStatus;
  className?: string;
  children: React.ReactNode;
}) {
  const note =
    status === "saving"
      ? { text: "Saving…", className: "text-muted-foreground" }
      : status === "failed"
        ? {
            text: "Not saved. Your changes are still here; try again.",
            className: "text-destructive",
          }
        : dirty
          ? { text: "Unsaved changes", className: "text-warning" }
          : null;

  return (
    <div
      className={cn(
        "sticky bottom-0 z-10 mt-3 flex flex-wrap items-center justify-end gap-2 border border-border bg-card/95 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur",
        "max-sm:-mx-3 max-sm:border-x-0 max-sm:[&>[data-slot=button]]:flex-1",
        className,
      )}
    >
      <span className="mr-auto hidden text-xs text-muted-foreground [@media(min-width:640px)_and_(hover:hover)_and_(pointer:fine)]:inline">
        <kbd className="font-mono">Ctrl/⌘ S</kbd> saves
      </span>
      {note && (
        <span
          role="note"
          className={cn(
            "text-xs font-semibold max-sm:basis-full max-sm:text-center touch:text-sm",
            note.className,
          )}
        >
          {note.text}
        </span>
      )}
      {children}
    </div>
  );
}

/** The primary submit button: a spinner replaces the icon while saving. */
export function SaveButton({
  label,
  saving = false,
  disabled = false,
  className,
  children,
}: {
  /** The accessible name; `children` can show a shorter text on phones. */
  label: string;
  saving?: boolean;
  disabled?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <Button
      type="submit"
      disabled={saving || disabled}
      aria-label={children ? label : undefined}
      className={cn("min-w-28 font-semibold", className)}
    >
      {saving ? <Spinner aria-hidden="true" /> : <Save aria-hidden="true" />}
      {children ?? label}
    </Button>
  );
}
