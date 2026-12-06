import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/db/schema/index";
import env from "@/lib/envVariables";
import { instrumentPostgresJsClient } from "@/db/newRelicTracing";

// Disable prefetch for serverless environments usually, but fine for standalone
const connectionString = env.DATABASE_URL;
const client = instrumentPostgresJsClient(postgres(connectionString));

export const db = drizzle(client, { schema });
