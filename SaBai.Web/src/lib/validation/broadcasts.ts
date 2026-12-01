import { z } from "zod";
import {
  BROADCAST_BODY_MAX_LENGTH,
  BROADCAST_SEVERITIES,
  BROADCAST_TITLE_MAX_LENGTH,
} from "@/lib/constants/broadcasts";

/**
 * Input of the compose form on /notifications. The API only requires a
 * non-empty title (up to 255 characters) and a non-empty body.
 */
export const sendBroadcastSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Please enter a title.")
    .max(
      BROADCAST_TITLE_MAX_LENGTH,
      `Title must be ${BROADCAST_TITLE_MAX_LENGTH} characters or fewer.`,
    ),
  body: z
    .string()
    .trim()
    .min(1, "Please enter a message.")
    .max(
      BROADCAST_BODY_MAX_LENGTH,
      `Message must be ${BROADCAST_BODY_MAX_LENGTH} characters or fewer.`,
    ),
  severity: z.enum(BROADCAST_SEVERITIES).default("info"),
});

export type SendBroadcastInput = z.input<typeof sendBroadcastSchema>;

/**
 * The fields of a live `broadcast` server-sent event the client uses. The
 * server sends the whole broadcast; unknown keys are stripped.
 */
export const broadcastNotificationSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  body: z.string(),
  severity: z.enum(BROADCAST_SEVERITIES),
  createdBy: z.string().nullable().optional(),
  publishedAt: z.string().nullable().optional(),
});

export type BroadcastNotification = z.infer<typeof broadcastNotificationSchema>;
