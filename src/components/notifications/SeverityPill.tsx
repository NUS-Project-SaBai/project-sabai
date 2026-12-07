import { cn } from "cn";
import {
  BROADCAST_SEVERITY_LABELS,
  type BroadcastSeverity as Severity,
} from "@/lib/constants/broadcasts";

// Same colour per severity as the broadcast toast outline; critical is solid
// red so it stands out in a list.
const SEVERITY_CLASS: Record<Severity, string> = {
  info: "border-band-border bg-accent text-accent-foreground",
  warning: "border-warning-border bg-warning-subtle text-warning",
  critical: "border-destructive bg-destructive text-destructive-foreground",
};

export default function SeverityPill({ severity }: { severity: Severity }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center border px-1.5 text-xs font-semibold",
        SEVERITY_CLASS[severity],
      )}
    >
      {BROADCAST_SEVERITY_LABELS[severity]}
    </span>
  );
}
