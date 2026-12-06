import "dotenv/config";
import { defineConfig } from "drizzle-kit";

// drizzle-kit only needs DATABASE_URL. Importing the full app env validation
// here would make `generate`/`migrate` fail on unrelated server secrets.
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to run drizzle-kit");
}

export default defineConfig({
  schema: "./src/db/schema",
  out: "./supabase/migrations", // Storing migrations in supabase folder is a good practice
  dialect: "postgresql",
  dbCredentials: {
    url: databaseUrl,
  },
});
