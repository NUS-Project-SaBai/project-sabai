/**
 * Client-safe environment variables.
 *
 * This module intentionally avoids importing Zod (or anything else heavy):
 * it is part of the app-wide bundle, and pulling a validation library in just
 * to check two strings made every page load ~30 KB (gzip) larger. The full
 * server schema still lives in `envVariables.ts`, which is only imported by
 * server code.
 */

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
}

const supabaseUrl = required(
  "NEXT_PUBLIC_SUPABASE_URL",
  process.env.NEXT_PUBLIC_SUPABASE_URL,
);
const supabasePublishableKey = required(
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);

try {
  new URL(supabaseUrl);
} catch {
  throw new Error(
    `Invalid environment variable: NEXT_PUBLIC_SUPABASE_URL ("${supabaseUrl}" is not a URL)`,
  );
}

const publicEnv = {
  NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: supabasePublishableKey,
};

export default publicEnv;
