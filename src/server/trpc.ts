/**
 * This is your entry point to setup the root configuration for tRPC on the server.
 * - `initTRPC` should only be used once per app.
 * - We export only the functionality that we use so we can enforce which base procedures should be used
 *
 * Learn how to create protected base procedures and other things below:
 * @see https://trpc.io/docs/v11/router
 * @see https://trpc.io/docs/v11/procedures
 */

import { initTRPC, TRPCError } from "@trpc/server";
import { ZodError } from "zod";
import { transformer } from "@/utils/transformer";
import { eq } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { users } from "@/db/schema";
import type { Context } from "./context";
import newrelic from "newrelic";

/**
 * The message every unexpected server failure reaches the client with. Raw
 * Drizzle/Cloudinary/AWS messages can contain SQL, bucket names or account
 * details, so they are logged server-side only. Authored TRPCError messages
 * (CONFLICT/NOT_FOUND/BAD_REQUEST/...) are safe and stay visible.
 */
const GENERIC_SERVER_ERROR_MESSAGE =
  "An unexpected error occurred, please try again later.";

const t = initTRPC.context<Context>().create({
  /**
   * @see https://trpc.io/docs/v11/data-transformers
   */
  transformer,
  /**
   * @see https://trpc.io/docs/v11/error-formatting
   */
  isDev: process.env.NODE_ENV !== "production",
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      message:
        error.code === "INTERNAL_SERVER_ERROR"
          ? GENERIC_SERVER_ERROR_MESSAGE
          : shape.message,
      // Structured field errors for form UIs; null for non-validation errors.
      zodError: error.cause instanceof ZodError ? error.cause.flatten() : null,
    };
  },
});

/**
 * Create a router
 * @see https://trpc.io/docs/v11/router
 */
export const router = t.router;

const tracingMiddleware = t.middleware(async ({ ctx, path, type, next }) =>
  newrelic.startSegment(`tRPC/${type}/${path}`, true, async () => {
    if (ctx.user) {
      newrelic.addCustomAttribute("enduser.id", ctx.user.id);
    }

    return next();
  }),
);

/**
 * Create an unprotected procedure
 * @see https://trpc.io/docs/v11/procedures
 **/
export const publicProcedure = t.procedure.use(tracingMiddleware);

type AppUser = { id: string; name: string };

/**
 * The auth lookup below runs in `isAuthed`, which executes once per procedure.
 * A single batched HTTP request can carry several procedures (patient + visits
 * + vitals + ...), so without memoisation the same `users` row is queried once
 * per procedure. Cache the in-flight promise on the shared request context so
 * all procedures in the batch await one query.
 */
const appUserByContext = new WeakMap<object, Promise<AppUser | null>>();

function getAppUser(ctx: Context, authUserId: string): Promise<AppUser | null> {
  let lookup = appUserByContext.get(ctx);
  if (!lookup) {
    lookup = db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(eq(users.authUserId, authUserId))
      .limit(1)
      .then((rows) => rows[0] ?? null);
    appUserByContext.set(ctx, lookup);
  }
  return lookup;
}

const isAuthed = t.middleware(async ({ ctx, next }) => {
  if (!ctx.user) {
    // ctx.user comes from context creation logic using Supabase Auth
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }

  // Every login must be linked by hand to a public.users row. That row's id
  // (not the auth user id) is what FKs such as consults.doctor_id reference.
  const appUser = await getAppUser(ctx, ctx.user.id);

  if (!appUser) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message:
        "This account has not been linked to a user yet. Ask an admin to link your account.",
    });
  }

  return next({
    ctx: {
      ...ctx,
      // infers that `user` is non-nullable to downstream resolvers
      user: ctx.user,
      // The public.users row for the logged-in account. Use appUser.id for FKs.
      appUser,
    },
  });
});

export const protectedProcedure = t.procedure
  .use(tracingMiddleware)
  .use(isAuthed);

/**
 * Merge multiple routers together
 * @see https://trpc.io/docs/v11/merging-routers
 */
export const mergeRouters = t.mergeRouters;

/**
 * Create a server-side caller
 * @see https://trpc.io/docs/v11/server/server-side-calls
 */
export const createCallerFactory = t.createCallerFactory;
