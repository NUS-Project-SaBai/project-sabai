import { toast, type ExternalToast } from "sonner";
import type { BroadcastNotification } from "@/lib/validation/broadcasts";

/** How long each severity stays on screen. Critical stays until dismissed. */
const TOAST_DURATION_MS: Record<BroadcastNotification["severity"], number> = {
  info: 10_000,
  warning: 10_000,
  critical: Infinity,
};

/**
 * Shows a clinic broadcast as a toast (as SaBai.Web.Nuxt does): the title,
 * the message as its description, coloured by severity (info, warning,
 * critical as error). Re-showing the same broadcast replaces it.
 */
export function showBroadcastToast(broadcast: BroadcastNotification) {
  const description = broadcast.senderName
    ? `${broadcast.body}\n— ${broadcast.senderName}`
    : broadcast.body;
  const options: ExternalToast = {
    id: `broadcast-${broadcast.id}`,
    description,
    duration: TOAST_DURATION_MS[broadcast.severity],
    classNames: { description: "whitespace-pre-line line-clamp-4" },
  };
  if (broadcast.severity === "critical") toast.error(broadcast.title, options);
  else if (broadcast.severity === "warning")
    toast.warning(broadcast.title, options);
  else toast.info(broadcast.title, options);
}
