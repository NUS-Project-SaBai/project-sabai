import { useState } from "react";
import { useSelector } from "@tanstack/react-form";
import { useRouter } from "next/router";
import SabaiLogo from "@/components/SabaiLogo";
import Head from "next/head";
import { z } from "zod";
import { useAppForm } from "@/components/form/app-form";
import { safeRedirectPath } from "@/lib/machines/authRedirect";
import { LogIn, OctagonAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

const loginSchema = z.object({
  email: z.string().min(1, "Email is required."),
  password: z.string().min(1, "Password is required."),
});

function ErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex gap-2 border border-destructive/40 bg-danger-subtle p-2 text-xs text-destructive touch:text-sm"
    >
      <OctagonAlert aria-hidden className="mt-px size-4 shrink-0" />
      <div>
        <p className="font-bold">Login failed</p>
        <p>{message}</p>
      </div>
    </div>
  );
}

export default function Login() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const form = useAppForm({
    defaultValues: { email: "", password: "" },
    validators: { onChange: loginSchema },
    onSubmit: async ({ value }) => {
      setError(null);

      try {
        // Imported on submit to keep Supabase out of the first-load bundle.
        const { supabase } = await import("@/lib/supabaseClient");
        const { error } = await supabase.auth.signInWithPassword(value);

        if (error) {
          setError(error.message);
          return;
        }

        // Back to the page the proxy or an expired session sent us from,
        // if it is a path on this site.
        await router.replace(safeRedirectPath(router.query.redirectTo));
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to sign in. Please try again.",
        );
      }
    },
  });

  // Cleared when the submit promise settles, even if sign-in throws.
  const loading = useSelector(form.store, (state) => state.isSubmitting);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Head>
        <title>Login | Sa&apos;Bai Biometrics</title>
      </Head>
      <header className="flex h-12 shrink-0 items-center gap-2 bg-chrome px-3 text-white">
        <SabaiLogo />
        <span className="text-base font-bold">Project Sa&apos;bai</span>
      </header>

      <main className="flex flex-1 items-start justify-center px-4 py-10 sm:items-center">
        <div className="w-full max-w-sm border border-border bg-card">
          <div className="border-b border-band-border bg-band px-4 py-2">
            <h1 className="text-sm font-bold text-chrome">Log in to Sabai</h1>
          </div>

          <form
            className="flex flex-col gap-3 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              void form.handleSubmit();
            }}
          >
            <form.AppField name="email">
              {(field) => (
                <field.TextField
                  label="Email address"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  autoFocus
                />
              )}
            </form.AppField>

            <form.AppField name="password">
              {(field) => (
                <field.TextField
                  label="Password"
                  type="password"
                  autoComplete="current-password"
                  required
                  placeholder="••••••••"
                />
              )}
            </form.AppField>

            {error && <ErrorBanner message={error} />}

            <Button type="submit" disabled={loading} className="w-full">
              <LogIn aria-hidden />
              {loading ? "Signing in…" : "Continue"}
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}

Login.getLayout = (page: React.ReactElement) => page;
