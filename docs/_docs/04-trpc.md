---
title: tRPC Setup Documentation
excerpt: How tRPC is configured and used in this project
permalink: /docs/trpc/
---

This document explains how tRPC is configured in this project, including authentication via Supabase and the data flow between client and server.

## Table of Contents

1. [Setup Overview](#1-setup-overview)
2. [Context Flow (Authentication)](#2-context-flow-authentication)
3. [Auth Middleware](#3-auth-middleware)
4. [Usage Examples](#4-usage-examples)
5. [Environment Variables](#5-environment-variables)
6. [API Structure](#6-api-structure)
7. [Troubleshooting](#7-troubleshooting)

---

## 1. Setup Overview

### Tech Stack

| Layer      | Technology                                           |
| ---------- | ---------------------------------------------------- |
| Framework  | Next.js 14+ (Pages Router)                           |
| API Layer  | tRPC v11                                             |
| Auth       | Supabase Auth (HttpOnly cookies via `@supabase/ssr`) |
| Database   | Supabase Postgres + Drizzle ORM                      |
| Validation | Zod                                                  |

### Folder Structure

```
src/
├── lib/
│   └── supabaseClient.ts      # Browser-side Supabase client
├── proxy.ts                   # Next.js proxy for session refresh (Next 16)
├── pages/
│   └── api/
│       ├── trpc/
│       │   └── [trpc].ts      # tRPC API handler (catch-all route)
│       └── referrals/[id]/
│           └── pdf.ts         # Plain route for a non-JSON response (see section 6)
├── server/
│   ├── context.ts             # Creates tRPC context with user from cookies
│   ├── trpc.ts                # tRPC initialization, procedures, middleware
│   ├── pdf/                   # Server-rendered PDFs (@react-pdf/renderer) and their fonts
│   └── routers/
│       ├── _app.ts            # Root router (merges all sub-routers)
│       └── village_codes_router.ts  # Example feature router
└── utils/
    ├── trpc.ts                # tRPC React client hooks
    └── transformer.ts         # SuperJSON transformer for Date/Map/Set
```

### How Client and Server Connect

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              BROWSER                                    │
├─────────────────────────────────────────────────────────────────────────┤
│  React Component                                                        │
│       │                                                                 │
│       ▼                                                                 │
│  trpc.villageCodesRouter.list.useQuery()   (from utils/trpc.ts)         │
│       │                                                                 │
│       ▼                                                                 │
│  httpBatchStreamLink → POST /api/trpc/villageCodesRouter.list           │
│       │                          (cookies sent automatically)           │
└───────┼─────────────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                           NEXT.JS SERVER                                │
├─────────────────────────────────────────────────────────────────────────┤
│  proxy.ts                                                               │
│       │  (refreshes expired Supabase tokens, sets new cookies)          │
│       ▼                                                                 │
│  pages/api/trpc/[trpc].ts                                              │
│       │                                                                 │
│       ▼                                                                 │
│  createContext({ req, res })   →   ctx.user (from Supabase)            │
│       │                                                                 │
│       ▼                                                                 │
│  appRouter → villageCodesRouter.list   (procedure executes)             │
│       │                                                                 │
│       ▼                                                                 │
│  Response (JSON) ─────────────────────────────────────────────────────▶│
└─────────────────────────────────────────────────────────────────────────┘
```

### SSR Decision

`src/utils/trpc.ts` sets `ssr: false`, so every query fetches from the client
after hydration. This is a deliberate tradeoff: Supabase uses HttpOnly cookies,
so the server already has the session and could prefetch data in `getServerSideProps`
or `_app`. Client-only fetching keeps the setup incremental: pages stay simple,
there is one request path (the browser's tRPC link), and cache invalidation is
handled in one place. A page whose first-load spinner becomes a measured problem
can adopt server prefetching individually later; nothing in the router or the
cookie-based auth blocks that.

---

## 2. Context Flow (Authentication)

This project uses **HttpOnly cookies** for authentication, which is more secure than storing tokens in JavaScript-accessible storage.

### Step-by-Step Flow

#### 1. User Logs In (Browser)

```typescript
// lib/supabaseClient.ts - uses createBrowserClient from @supabase/ssr
import { createBrowserClient } from "@supabase/ssr";

export const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
);

// Login triggers Supabase to set HttpOnly cookies automatically
await supabase.auth.signInWithPassword({ email, password });
```

When a user logs in, Supabase sets several HttpOnly cookies:

- `sb-<project-ref>-auth-token` — Contains the access token and refresh token

#### 2. Browser Makes tRPC Request

```typescript
// utils/trpc.ts - cookies are sent automatically
httpBatchStreamLink({
  url: `${getBaseUrl()}/api/trpc`,
  // No manual Authorization header needed!
  // Cookies are attached automatically by the browser.
  transformer,
}),
```

#### 3. Middleware Refreshes Session

```typescript
// proxy.ts - runs BEFORE API routes
export async function proxy(request: NextRequest) {
  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        // Update cookies on request (for downstream handlers)
        // Update cookies on response (for browser)
      },
    },
  });

  // This refreshes expired tokens automatically
  await supabase.auth.getUser();

  return supabaseResponse;
}
```

#### 4. Context Extracts User from Cookies

```typescript
// server/context.ts
export const createContext = async ({ req, res }: CreateNextContextOptions) => {
  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        // Parse cookies from the raw header string
        return parseCookieHeader(req.headers.cookie ?? "").filter(
          (cookie): cookie is { name: string; value: string } =>
            cookie.value !== undefined,
        );
      },
      setAll(cookiesToSet) {
        // Write refreshed cookies back to the response
        cookiesToSet.forEach(({ name, value, options }) => {
          res.appendHeader(
            "Set-Cookie",
            serializeCookieHeader(name, value, options),
          );
        });
      },
    },
  });

  // Validate the session and get the user
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return {
    req,
    res,
    user, // null if not authenticated
  };
};
```

#### 5. Procedure Accesses `ctx.user`

```typescript
// server/routers/village_codes_router.ts
list: protectedProcedure
  .input(z.object({ includeHidden: z.boolean().default(false) }))
  .query(async ({ ctx, input }) => {
    // ctx.user is guaranteed to be non-null in protectedProcedure
    console.log("Request by:", ctx.user.email);

    return await db.query.villageCodes.findMany({...});
  }),
```

---

## 3. Auth Middleware

### Procedure Types

The tRPC server defines two procedure types in `server/trpc.ts`:

#### `publicProcedure`

Anyone can call this, even unauthenticated users.

```typescript
export const publicProcedure = t.procedure;
```

#### `protectedProcedure`

Only logged-in users **whose login is linked to a `public.users` row** can call this.

```typescript
const isAuthed = t.middleware(async ({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }

  // Look up the public.users row linked to this login.
  const [appUser] = await db
    .select()
    .from(users)
    .where(eq(users.authUserId, ctx.user.id))
    .limit(1);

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
      // TypeScript now knows `user` is non-nullable
      user: ctx.user,
      // The public.users row for the logged-in account. Use appUser.id for FKs.
      appUser,
    },
  });
});

export const protectedProcedure = t.procedure.use(isAuthed);
```

### How It Works

1. Every request goes through `createContext()`, which sets `ctx.user` (or `null`).
2. `protectedProcedure` adds a middleware that checks `ctx.user`.
3. If `ctx.user` is `null`, it throws a `TRPCError` with code `UNAUTHORIZED` (401).
4. Otherwise it looks up the `public.users` row whose `auth_user_id` is `ctx.user.id`.
   If there is none, it throws `FORBIDDEN` (403): the person is logged in, but an
   admin has not linked their login to a user yet.
5. The procedure runs with both `ctx.user` and `ctx.appUser` set.

### `ctx.user` vs `ctx.appUser`

A protected procedure has two different IDs available. Most bugs here come from
using the wrong one.

| Value            | What it is                                                | Use it for                                      |
| ---------------- | --------------------------------------------------------- | ----------------------------------------------- |
| `ctx.appUser.id` | The `public.users` ID: the person, as the app knows them. | **Every foreign key** and `withUserTransaction` |
| `ctx.user.id`    | The Supabase auth (`auth.users`) ID: the login.           | Supabase Auth calls only                        |

Tables that record who did something (`consults.doctor_id`, `stock_changes.user_id`)
reference `public.users.id`, not `auth.users.id`. Passing `ctx.user.id` instead
fails with a foreign key violation:

```typescript
// ✅ Correct
await tx.insert(consults).values({ ...consultData, doctorId: ctx.appUser.id });

// ❌ FK violation: this is an auth.users ID, not a public.users ID
await tx.insert(consults).values({ ...consultData, doctorId: ctx.user.id });
```

The same goes for `withUserTransaction(ctx.appUser.id, ...)`. It sets
`app.current_user_id`, which `get_current_user_id()` reads inside triggers such as
the medication stock audit log. That value must be a `public.users` ID, so the
`stock_changes.user_id` FK holds.

---

## 4. Usage Examples

### Defining Routes

#### Public Route (No Auth Required)

```typescript
// server/routers/_app.ts
import { publicProcedure, router } from "../trpc";

export const appRouter = router({
  healthcheck: publicProcedure.query(() => "yay!"),
});
```

#### Protected Route (Auth Required)

```typescript
// server/routers/village_codes_router.ts
import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { db } from "@/db/drizzle";
import { villageCodes } from "@/db/schema";

export const villageCodesRouter = router({
  list: protectedProcedure
    .input(z.object({ includeHidden: z.boolean().default(false) }))
    .query(async ({ ctx, input }) => {
      // ctx.user is typed as non-nullable here
      return await db.query.villageCodes.findMany({
        where: input.includeHidden
          ? undefined
          : eq(villageCodes.isVisible, true),
      });
    }),

  create: protectedProcedure
    .input(
      z.object({
        code: z.string().min(1),
        name: z.string().min(1),
        colorHex: z.string().regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/),
      }),
    )
    .mutation(async ({ input }) => {
      const [newCode] = await db.insert(villageCodes).values(input).returning();
      return newCode;
    }),
});
```

### Calling from React Components

#### Query (Fetching Data)

```tsx
import { trpc } from "@/utils/trpc";

function VillageCodeList() {
  const { data, isLoading, error } = trpc.villageCodesRouter.list.useQuery({
    includeHidden: false,
  });

  if (isLoading) return <div>Loading...</div>;
  if (error) return <div>Error: {error.message}</div>;

  return (
    <ul>
      {data?.map((code) => (
        <li key={code.id}>{code.name}</li>
      ))}
    </ul>
  );
}
```

#### Mutation (Creating/Updating Data)

```tsx
import { trpc } from "@/utils/trpc";

function CreateVillageCode() {
  const utils = trpc.useUtils();

  const createMutation = trpc.villageCodesRouter.create.useMutation({
    onSuccess: () => {
      // Invalidate and refetch the list
      utils.villageCodesRouter.list.invalidate();
    },
    onError: (error) => {
      if (error.data?.code === "UNAUTHORIZED") {
        alert("Please log in to create village codes");
      }
    },
  });

  const handleSubmit = (formData: FormData) => {
    createMutation.mutate({
      code: formData.get("code") as string,
      name: formData.get("name") as string,
      colorHex: "#3b82f6",
    });
  };

  return (
    <form onSubmit={handleSubmit}>
      {/* form fields */}
      <button disabled={createMutation.isLoading}>
        {createMutation.isLoading ? "Creating..." : "Create"}
      </button>
    </form>
  );
}
```

#### Error Handling

```tsx
const { data, error } = trpc.villageCodesRouter.list.useQuery({
  includeHidden: false,
});

if (error) {
  switch (error.data?.code) {
    case "UNAUTHORIZED":
      return <RedirectToLogin />;
    case "NOT_FOUND":
      return <NotFoundMessage />;
    case "INTERNAL_SERVER_ERROR":
      return <GenericError />;
    default:
      return <div>Something went wrong</div>;
  }
}
```

---

## 5. Environment Variables

Create a `.env` file in the project root:

```bash
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key-here

# Optional: For server-side admin operations (NEVER expose to browser)
# SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

### Variable Descriptions

| Variable                               | Required | Description                                                                                |
| -------------------------------------- | -------- | ------------------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`             | ✅       | Your Supabase project URL                                                                  |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | ✅       | The **publishable** (public) key. Safe for browser. Used for auth flows.                   |
| `SUPABASE_SERVICE_ROLE_KEY`            | ❌       | Admin key. **Never expose to browser.** Only use in server-side code for admin operations. |

> ⚠️ **Security Note**: Variables prefixed with `NEXT_PUBLIC_` are bundled into the client JavaScript. Never put sensitive keys there.

---

## 6. API Structure

All API logic is exposed via [tRPC](https://trpc.io/) under `/api/trpc/`. The one
exception is a response the browser must open as a file, such as a PDF; see
[Files and other non-JSON responses](#files-and-other-non-json-responses).

### Queries (GET)

```
GET /api/trpc/<router>.<procedure>?batch=1&input=<URL-encoded JSON>
```

The `batch=1` parameter indicates a single-procedure call. The `input` query param is a URL-encoded JSON object with the shape:

```json
{"0": {"json": <your input object>}}
```

**Example — `villageCodesRouter.list`:**
```
http://localhost:3000/api/trpc/villageCodesRouter.list?batch=1&input=%7B%220%22%3A%7B%22json%22%3A%7B%22includeHidden%22%3Afalse%7D%7D%7D
```

Decoded `input`:
```json
{"0": {"json": {"includeHidden": false}}}
```

#### Mutations — JSON body (POST)

Used for mutations that **do not** involve file uploads.

| | |
|---|---|
| **Method** | `POST` |
| **URL** | `http://localhost:3000/api/trpc/<router>.<procedure>` |
| **Content-Type** | `application/json` |

**Body (raw JSON):**
```json
[{"json": <your input object>}]
```

**Example — `villageCodesRouter.delete`:**
```json
[{"json": {"id": 1}}]
```

### Mutations — form-data (POST)

Used for mutations that carry **file uploads** (e.g. `patientsRouter.create`, `patientsRouter.update`). Set the body type to `form-data` in Postman — do **not** set `Content-Type` manually, as Postman will add the correct `multipart/form-data` boundary automatically.

| | |
|---|---|
| **Method** | `POST` |
| **URL** | `http://localhost:3000/api/trpc/<router>.<procedure>` |
| **Body type** | `form-data` |

**Example — `patientsRouter.create` form fields:**

| Key | Type | Example Value |
|---|---|---|
| `name` | Text | `Jane Doe` |
| `identificationNumber` | Text | `123456789` |
| `gender` | Text | `female` |
| `dateOfBirth` | Text | `1990-01-15` |
| `drugAllergy` | Text | `penicillin` |
| `hasPoorCard` | Text | `true` |
| `hasBS2Card` | Text | `false` |
| `hasSabaiCard` | Text | `false` |
| `patientImage` | File | _(select a file)_ |

### Files and other non-JSON responses

tRPC responses are always JSON, so a link that should open a file (for example
the referral PDF at `GET /api/referrals/:id/pdf`) needs a plain Next.js API
route under `src/pages/api/`. Keep the data in a tRPC procedure and call it from
the route with a server-side caller, so the route gets the same login and
account-link checks as every other call:

```ts
// src/pages/api/referrals/[id]/pdf.ts (simplified)
const ctx = await createContext({ req, res });
const caller = appRouter.createCaller(ctx);

let data;
try {
  data = await caller.referralRouter.getPdfData({ id });
} catch (err) {
  // The caller wraps every failure, database errors included, in a TRPCError.
  const error = getTRPCErrorFromUnknown(err);
  // UNAUTHORIZED -> 401, FORBIDDEN -> 403, NOT_FOUND -> 404, ...
  const status = getHTTPStatusCodeFromError(error);
  if (status >= 500) {
    // Log server errors, and keep their details out of the response.
    console.error("referral pdf: getPdfData failed", { referralId: id, error });
    return res.status(status).json({ error: "Internal server error" });
  }
  return res.status(status).json({ error: error.message });
}

res.setHeader("Content-Type", "application/pdf");
res.status(200).send(await renderReferralPdf(data));
```

Link to the route with a plain `<a>` (not `next/link`), since it is not a page.
If the route reads files from disk at runtime (the PDF fonts in
`src/server/pdf/fonts/`), list them under `outputFileTracingIncludes` in
`next.config.ts`, or the deployed function will not have them.

## 7. Troubleshooting

### Problem: `ctx.user` is always `null`

**Possible Causes & Fixes:**

1. **Cookies not being sent**
   - Check browser DevTools → Network tab → Request Headers → `Cookie`
   - Ensure `proxy.ts` is in `src/` (not `src/pages/`)
   - Verify the middleware matcher isn't excluding `/api/trpc`

2. **Middleware not running**
   - Add a `console.log` at the top of `proxy.ts` to verify it executes
   - Check `matcher` config isn't too restrictive

3. **Cookie parsing error**
   - Ensure `parseCookieHeader` is imported from `@supabase/ssr`
   - Check that `req.headers.cookie` isn't malformed

4. **Session expired and not refreshed**
   - The middleware should call `await supabase.auth.getUser()` to trigger refresh
   - Verify `setAll` correctly writes cookies to the response

**Debug Snippet:**

```typescript
// Add to server/context.ts temporarily
export const createContext = async ({ req, res }: CreateNextContextOptions) => {
  console.log("Raw cookies:", req.headers.cookie);

  const supabase = createServerClient(/* ... */);

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  console.log("User:", user?.email ?? "null");
  console.log("Error:", error?.message ?? "none");

  return { req, res, user };
};
```

### Problem: 404 on tRPC routes

**Cause:** The API route file is in the wrong location.

**Fix:** Ensure the file is at:

```
src/pages/api/trpc/[trpc].ts
```

Not at:

```
src/pages/api/[trpc].ts  ❌
```

The URL path is `/api/trpc/procedureName`, so the file must be in a `trpc/` folder.

### Problem: Type errors with `ctx.user`

**Cause:** TypeScript doesn't know `user` is non-null in `protectedProcedure`.

**Fix:** The `isAuthed` middleware should narrow the type:

```typescript
const isAuthed = t.middleware(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  return next({
    ctx: {
      ...ctx,
      user: ctx.user, // This narrows the type
    },
  });
});
```

### Problem: CORS errors in development

**Cause:** Making requests to the wrong origin.

**Fix:** Ensure `getBaseUrl()` returns an empty string on the client:

```typescript
function getBaseUrl() {
  if (typeof window !== "undefined") return ""; // Relative URL
  // ... server-side logic
}
```

### Problem: Stale data after mutations

**Fix:** Invalidate queries after mutations:

```typescript
const utils = trpc.useUtils();

const mutation = trpc.villageCodesRouter.create.useMutation({
  onSuccess: () => {
    utils.villageCodesRouter.list.invalidate();
  },
});
```

### Problem: `superjson` transformer errors

**Cause:** Mismatched transformers between client and server.

**Fix:** Ensure both use the same transformer:

```typescript
// utils/transformer.ts
import superjson from "superjson";
export const transformer = superjson;

// server/trpc.ts
import { transformer } from "@/utils/transformer";
const t = initTRPC.context<Context>().create({ transformer });

// utils/trpc.ts
import { transformer } from "./transformer";
export const trpc = createTRPCNext<AppRouter>({
  config() {
    return {
      links: [httpBatchStreamLink({ transformer /* ... */ })],
    };
  },
  transformer,
});
```

---

## Quick Reference

### Creating a New Router

1. Create `src/server/routers/myFeatureRouter.ts`
2. Define procedures using `publicProcedure` or `protectedProcedure`
3. Register in `src/server/routers/_app.ts`:

```typescript
import { myFeatureRouter } from "./myFeatureRouter";

export const appRouter = router({
  myFeature: myFeatureRouter,
});
```

### Accessing the User in Procedures

```typescript
// In protectedProcedure, ctx.user and ctx.appUser are guaranteed non-null
myProcedure: protectedProcedure.query(({ ctx }) => {
  const userId = ctx.appUser.id; // public.users ID: use this for FKs
  const name = ctx.appUser.name;
  const email = ctx.user.email; // email lives on the auth user only
  // ...
});
```

### Typed Inputs/Outputs

```typescript
// Get input/output types for any procedure
import type { RouterInput, RouterOutput } from "@/utils/trpc";

type ListInput = RouterInput["villageCodesRouter"]["list"];
// { includeHidden: boolean }

type ListOutput = RouterOutput["villageCodesRouter"]["list"];
// VillageCode[]
```
