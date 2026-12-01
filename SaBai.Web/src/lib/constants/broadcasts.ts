export const BROADCAST_SEVERITIES = ["info", "warning", "critical"] as const;
export type BroadcastSeverity = (typeof BROADCAST_SEVERITIES)[number];

export const BROADCAST_SEVERITY_LABELS: Record<BroadcastSeverity, string> = {
  info: "Info",
  warning: "Warning",
  critical: "Critical",
};

export const BROADCAST_TITLE_MAX_LENGTH = 255;
// The API has no cap; this keeps a broadcast readable in a toast and the history.
export const BROADCAST_BODY_MAX_LENGTH = 5000;

// Server-sent events stream of published broadcasts (path under the API base URL).
export const BROADCAST_STREAM_PATH = "/broadcasts/stream";
export const BROADCAST_EVENT = "broadcast";
