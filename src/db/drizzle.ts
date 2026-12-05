import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/db/schema/index";
import env from "@/lib/envVariables";
import { instrumentPostgresJsClient } from "@/db/newRelicTracing";

// Direct connection to the database as the table owner (RLS is bypassed for
// owners). This assumes a single `next start` instance; if the app is ever
// deployed multi-instance, point production at the Supavisor session pooler
// instead of scaling this pool.
const connectionString = env.DATABASE_URL;
const client = instrumentPostgresJsClient(
  postgres(connectionString, {
    max: 10,
    idle_timeout: 20,
    connect_timeout: 10,
  }),
);

export const db = drizzle(client, { schema });
