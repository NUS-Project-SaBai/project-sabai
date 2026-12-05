import type { ComponentProps, ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/interactive/Button/Button";

// The shadcn-button branch moves ButtonColour into Button.tsx. Deriving it from
// the component keeps this branch compiling both before and after that merge,
// without importing the soon-to-be-deleted buttonStyles module.
type ButtonColour = NonNullable<ComponentProps<typeof Button>["colour"]>;

export type ConfirmDialogRow = [label: string, value: ReactNode];

export type ConfirmDialogProps = {
  /** Header text, e.g. "Confirm Deletion?" or "Confirm Rejection?". */
  title: string;
  /** Label/value pairs shown in the summary table. */
  rows: ConfirmDialogRow[];
  onConfirm: () => void;
  onCancel: () => void;
  /** Disables Confirm and swaps its label to `pendingTitle` while true. */
  isPending?: boolean;
  confirmTitle?: string;
  pendingTitle?: string;
  /** Colour of the Confirm button; use "red" for destructive actions. */
  confirmColour?: ButtonColour;
};

/**
 * Shared confirmation dialog: a titled alert dialog, a label/value summary
 * table and Cancel/Confirm actions. Used for deletes, rejections and other
 * "are you sure" prompts so every confirmation looks and behaves the same.
 *
 * The action row stays pinned while the summary scrolls on short screens.
 * While `isPending` is true the Confirm button is disabled, which prevents a
 * second submit from being fired before the request settles.
 */
export function ConfirmDialog({
  title,
  rows,
  onConfirm,
  onCancel,
  isPending = false,
  confirmTitle = "Confirm",
  pendingTitle = confirmTitle,
  confirmColour = "emerald",
}: ConfirmDialogProps) {
  return (
    <AlertDialog
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel();
      }}
    >
      <AlertDialogContent
        aria-describedby={undefined}
        className="flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md flex-col gap-0 overflow-hidden rounded-xl bg-white p-6 text-slate-900 shadow-xl data-[size=default]:max-w-md data-[size=default]:sm:max-w-md"
      >
        <AlertDialogHeader className="-mx-6 mb-4 flex shrink-0 flex-row items-start justify-between gap-4 border-b border-slate-100 px-6 pb-4 text-left">
          <AlertDialogTitle className="flex min-h-10 items-center text-2xl font-bold tracking-tight text-slate-900">
            {title}
          </AlertDialogTitle>
          <div className="flex shrink-0 flex-col items-end">
            <div className="flex w-28 items-end justify-end">
              <Button
                title="Close"
                aria-label="Close"
                colour="red"
                onClick={onCancel}
              />
            </div>
            <span className="mt-1 text-xs text-slate-400">or press Esc</span>
          </div>
        </AlertDialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <table>
            <tbody>
              {rows.map(([label, value]) => (
                <tr key={label}>
                  <td className="pr-4 align-top">{label}</td>
                  <td className="whitespace-normal wrap-anywhere">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <AlertDialogFooter className="-mx-6 -mb-6 mt-4 flex shrink-0 flex-row gap-2 rounded-b-xl border-t border-slate-100 bg-white p-6">
          <Button
            onClick={onCancel}
            colour="red"
            title="Cancel"
            className="w-full"
          />
          <Button
            onClick={onConfirm}
            colour={confirmColour}
            disabled={isPending}
            title={isPending ? pendingTitle : confirmTitle}
            className="w-full"
          />
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export default ConfirmDialog;
