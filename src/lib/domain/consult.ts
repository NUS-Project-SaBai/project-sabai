import { isWithinConsultEditWindow } from "@/lib/utils/consult";

/** What decides whether a consult can still be edited. */
export type EditableConsult = {
  /** public.users id of the doctor who wrote it. */
  doctorId: string;
  createdAt: Date | string;
};

export type ConsultEditCheck =
  | { ok: true }
  | { ok: false; reason: "not-author" | "window-closed"; message: string };

export const CONSULT_EDIT_MESSAGES = {
  "not-author": "Only the doctor who wrote this consult can edit it.",
  "window-closed":
    "This consult can no longer be edited (24-hour window has passed).",
} as const;

/**
 * Whether `userId` may edit the consult: only its author, and only within
 * the edit window (see `isWithinConsultEditWindow`). Enforced by
 * `consultsRouter.update`; the UI can use it to disable Edit with the reason.
 */
export function canEditConsult(
  consult: EditableConsult,
  userId: string,
  now: number = Date.now(),
): ConsultEditCheck {
  if (consult.doctorId !== userId) {
    return {
      ok: false,
      reason: "not-author",
      message: CONSULT_EDIT_MESSAGES["not-author"],
    };
  }
  if (!isWithinConsultEditWindow(consult.createdAt, now)) {
    return {
      ok: false,
      reason: "window-closed",
      message: CONSULT_EDIT_MESSAGES["window-closed"],
    };
  }
  return { ok: true };
}

/** Whether `userId` wrote the consult (shown as `isAuthor`). */
export function isConsultAuthor(
  consult: Pick<EditableConsult, "doctorId">,
  userId: string,
): boolean {
  return consult.doctorId === userId;
}
