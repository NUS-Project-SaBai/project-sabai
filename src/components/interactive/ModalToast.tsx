import { useEffect } from "react";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";

/** Toasts raised inside a modal use this toaster (`toasterId: "modal"`). */
export const MODAL_TOASTER_ID = "modal";

/**
 * A toaster rendered inside a modal dialog. A modal hides the rest of the
 * page from screen readers and the pointer, so its messages are shown here
 * instead of the app toaster. They are dismissed when the modal closes.
 */
export default function ModalToast() {
  useEffect(() => {
    return () => {
      for (const shown of toast.getToasts()) {
        if ("toasterId" in shown && shown.toasterId === MODAL_TOASTER_ID) {
          toast.dismiss(shown.id);
        }
      }
    };
  }, []);

  return (
    <Toaster
      id={MODAL_TOASTER_ID}
      position="bottom-right"
      richColors
      closeButton
    />
  );
}
