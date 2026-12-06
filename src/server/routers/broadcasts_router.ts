import { desc, eq, getTableColumns, gt, sql } from "drizzle-orm";
import { z } from "zod";

import { broadcasts, users } from "@/db/schema";
import { db } from "@/db/drizzle";
import {
  BROADCAST_NEW_EVENT,
  BROADCAST_TOPIC,
  BROADCAST_LIST_DEFAULT_LIMIT,
  BROADCAST_LIST_MAX_LIMIT,
} from "@/lib/constants/broadcasts";
import { sendBroadcastSchema } from "@/lib/validation/broadcasts";
import { protectedProcedure, router } from "@/server/trpc";
import { publishBroadcast } from "@/server/utils/realtime";
import type { BroadcastDelivery } from "@/lib/domain/broadcast";

const listInputSchema = z
  .object({
    limit: z
      .number()
      .int()
      .min(1)
      .max(BROADCAST_LIST_MAX_LIMIT)
      .default(BROADCAST_LIST_DEFAULT_LIMIT),
    since: z.number().int().optional(),
  })
  .optional();

export const broadcastsRouter = router({
  list: protectedProcedure.input(listInputSchema).query(async ({ input }) => {
    const limit = input?.limit ?? BROADCAST_LIST_DEFAULT_LIMIT;
    const since = input?.since;

    const query = db
      .select({ ...getTableColumns(broadcasts), senderName: users.name })
      .from(broadcasts)
      .leftJoin(users, eq(broadcasts.createdBy, users.id))
      .where(since === undefined ? undefined : gt(broadcasts.id, since))
      .orderBy(desc(broadcasts.id));

    // With since, return every newer row. A limit would keep only the newest
    // ones, and a client that moves since past them would never get the rest.
    return since === undefined ? query.limit(limit) : query;
  }),

  // Transactional outbox: the INSERT is the source of truth and the Realtime
  // push is best-effort. Rows left with published_at = NULL are for a retry
  // relay to pick up (not built yet). See src/lib/domain/broadcast.ts.
  //
  // Returns the row plus what happened to the push: `delivery` is
  // "published" or "failed", and `deliveryRecorded` is false when that
  // outcome could not be saved on the row (so the row may look unsent even
  // though it was delivered).
  send: protectedProcedure
    .input(sendBroadcastSchema)
    .mutation(async ({ input, ctx }) => {
      const { id: senderId, name: senderName } = ctx.appUser;

      const [inserted] = await db
        .insert(broadcasts)
        .values({ ...input, createdBy: senderId })
        .returning();
      // Same shape as list, so clients can render the toast without a lookup.
      const row = { ...inserted, senderName };

      let delivery: Exclude<BroadcastDelivery, "pending"> = "published";
      try {
        await publishBroadcast({
          topic: BROADCAST_TOPIC,
          event: BROADCAST_NEW_EVENT,
          payload: row,
        });
      } catch (error) {
        console.error(`Failed to publish broadcast ${row.id}:`, error);
        delivery = "failed";
      }

      // The row is already saved, so never throw from here: a client retry
      // would create a duplicate broadcast.
      try {
        const [updatedRow] = await db
          .update(broadcasts)
          .set(
            delivery === "published"
              ? { publishedAt: sql`now()` }
              : { attempts: sql`${broadcasts.attempts} + 1` },
          )
          .where(eq(broadcasts.id, row.id))
          .returning();
        return {
          ...updatedRow,
          senderName,
          delivery,
          deliveryRecorded: true,
        };
      } catch (error) {
        console.error(
          delivery === "published"
            ? `Broadcast ${row.id} was delivered but publishedAt could not be saved; it still looks unsent, and a retry relay would send it again:`
            : `Broadcast ${row.id} was not delivered and the failed attempt could not be counted:`,
          error,
        );
        return { ...row, delivery, deliveryRecorded: false };
      }
    }),
});
