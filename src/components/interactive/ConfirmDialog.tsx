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
 * table and right-aligned Cancel/Confirm actions. Used for deletes, rejections
 * and other "are you sure" prompts so every confirmation looks and behaves the
 * same.
 *
 * Cancel is always the quiet secondary button. Confirm is the navy primary
 * action unless `confirmColour="red"`, which marks a destructive action.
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
  const destructive = confirmColour === "red";

  return (
    <AlertDialog
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel();
      }}
    >
      <AlertDialogContent
        aria-describedby={undefined}
        className="flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md flex-col gap-0 overflow-hidden rounded-xl bg-background p-4 text-foreground shadow-xl sm:p-6 data-[size=default]:max-w-md data-[size=default]:sm:max-w-md"
      >
        <AlertDialogHeader className="mb-4 shrink-0 text-left">
          <AlertDialogTitle className="text-lg font-semibold tracking-tight text-balance sm:text-xl">
            {title}
          </AlertDialogTitle>
        </AlertDialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <table className="w-full text-sm">
            <tbody className="divide-y divide-border">
              {rows.map(([label, value]) => (
                <tr key={label}>
                  <td className="py-2 pr-4 align-top text-muted-foreground">
                    {label}
                  </td>
                  <td className="py-2 align-top font-medium whitespace-normal wrap-anywhere">
                    {value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <AlertDialogFooter className="-mx-4 -mb-4 mt-4 flex shrink-0 flex-col-reverse gap-2 rounded-b-xl border-t bg-transparent p-4 sm:-mx-6 sm:-mb-6 sm:flex-row sm:justify-end sm:p-6">
          <Button
            onClick={onCancel}
            colour="white"
            title="Cancel"
            className="w-full sm:w-auto"
          />
          <Button
            onClick={onConfirm}
            colour={destructive ? "red" : "emerald"}
            disabled={isPending}
            title={isPending ? pendingTitle : confirmTitle}
            className="w-full sm:w-auto"
          />
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export default ConfirmDialog;
