import type { ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Button,
  type ButtonColour,
} from "@/components/interactive/Button/Button";

export type ConfirmDialogRow = [label: string, value: ReactNode];

export type ConfirmDialogProps = {
  title: string;
  /** Label/value pairs shown in the summary table. */
  rows: ConfirmDialogRow[];
  onConfirm: () => void;
  onCancel: () => void;
  /**
   * The confirmed action is running: Confirm shows `pendingTitle`, and the
   * dialog cannot be dismissed (Cancel, Esc) until it settles, so the outcome
   * is never hidden behind a closed dialog.
   */
  isPending?: boolean;
  confirmTitle?: string;
  pendingTitle?: string;
  /** Use "red" for destructive actions. */
  confirmColour?: ButtonColour;
};

/**
 * An "are you sure" dialog summarising what is about to change. Open while
 * mounted; `onCancel` is never called while `isPending`.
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
        if (!nextOpen && !isPending) onCancel();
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
            disabled={isPending}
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
