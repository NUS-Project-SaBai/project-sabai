/**
 * Client-safe environment variables. Deliberately Zod-free: this module is in
 * the app-wide bundle, where Zod would add ~30 KB (gzip) to check two strings.
 * The server-only schema lives in `envVariables.ts`.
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
