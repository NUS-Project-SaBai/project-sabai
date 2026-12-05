import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/db/schema/index";
import env from "@/lib/envVariables";
import { instrumentPostgresJsClient } from "@/db/newRelicTracing";

// Connects as the table owner, so RLS is bypassed. The pool is sized for a
// single `next start` instance; a multi-instance deployment should use the
// Supavisor session pooler instead of growing it.
const client = instrumentPostgresJsClient(
  postgres(env.DATABASE_URL, {
    max: 10,
    idle_timeout: 20,
    connect_timeout: 10,
  }),
);

export const db = drizzle(client, { schema });
