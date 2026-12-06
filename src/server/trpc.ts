import { initTRPC, TRPCError } from "@trpc/server";
import { ZodError } from "zod";
import { transformer } from "@/utils/transformer";
import { eq } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { users } from "@/db/schema";
import type { Context } from "./context";
import newrelic from "newrelic";

// Raw Drizzle/Cloudinary/AWS messages can leak SQL, bucket names or account
// details, so unexpected failures reach the client with this message only.
// Authored TRPCError messages (CONFLICT, NOT_FOUND, ...) pass through.
const GENERIC_SERVER_ERROR_MESSAGE =
  "An unexpected error occurred, please try again later.";

const t = initTRPC.context<Context>().create({
  transformer,
  isDev: process.env.NODE_ENV !== "production",
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      message:
        error.code === "INTERNAL_SERVER_ERROR"
          ? GENERIC_SERVER_ERROR_MESSAGE
          : shape.message,
      // Field errors for form UIs.
      zodError: error.cause instanceof ZodError ? error.cause.flatten() : null,
    };
  },
});

export const router = t.router;

const tracingMiddleware = t.middleware(async ({ ctx, path, type, next }) =>
  newrelic.startSegment(`tRPC/${type}/${path}`, true, async () => {
    if (ctx.user) {
      newrelic.addCustomAttribute("enduser.id", ctx.user.id);
    }

    return next();
  }),
);

export const publicProcedure = t.procedure.use(tracingMiddleware);

type AppUser = { id: string; name: string };

// isAuthed runs once per procedure, and every procedure in a batched request
// shares one context, so cache the lookup per context to query it once.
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
      // Narrows `user` to non-null for downstream resolvers.
      user: ctx.user,
      appUser,
    },
  });
});

export const protectedProcedure = t.procedure
  .use(tracingMiddleware)
  .use(isAuthed);

export const createCallerFactory = t.createCallerFactory;
