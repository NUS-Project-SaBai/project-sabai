import { useState } from "react";
import { useSelector } from "@tanstack/react-form";
import { useRouter } from "next/router";
import Image from "next/image";
import Head from "next/head";
import { z } from "zod";
import { useAppForm } from "@/components/form/app-form";
import { paths } from "@/utils/paths";

const loginSchema = z.object({
  email: z.string().min(1, "Email is required."),
  password: z.string().min(1, "Password is required."),
});

function ErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="rounded-lg bg-red-50 p-3.5 border border-red-100"
    >
      <div className="flex gap-2.5">
        <svg
          className="mt-0.5 h-4 w-4 shrink-0 text-red-400"
          viewBox="0 0 20 20"
          fill="currentColor"
        >
          <path
            fillRule="evenodd"
            d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
            clipRule="evenodd"
          />
        </svg>
        <div>
          <p className="text-sm font-medium text-red-800">Login failed</p>
          <p className="mt-0.5 text-sm text-red-700">{message}</p>
        </div>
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
        // Keep the auth SDK out of the login page's first-load bundle; it is
        // only needed once the user submits.
        const { supabase } = await import("@/lib/supabaseClient");
        const { error } = await supabase.auth.signInWithPassword(value);

        if (error) {
          setError(error.message);
          return;
        }

        await router.push(paths.patient());
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to sign in. Please try again.",
        );
      }
    },
  });

  // The button must never stay in its busy state, even if sign-in throws.
  // TanStack Form clears `isSubmitting` when the submit promise settles.
  const loading = useSelector(form.store, (state) => state.isSubmitting);

  return (
    <div className="relative flex min-h-screen items-center justify-center">
      <Head>
        <title>Login | Sa&apos;Bai Biometrics</title>
      </Head>
      <Image
        src="/cambodia-image.webp"
        alt="Angkor Wat, Cambodia"
        fill
        sizes="100vw"
        className="object-cover"
        priority
      />
      <div className="absolute inset-0 bg-black/50" />

      <div className="relative z-10 w-full max-w-md px-4">
        <div className="rounded-2xl bg-white px-8 py-10 shadow-2xl">
          {/* Header */}
          <div className="mb-4 text-center">
            <Image
              src="/sabaiLogo.png"
              alt="Sabai logo"
              width={56}
              height={56}
              className="mx-auto mb-4"
            />
            <h1 className="text-2xl font-bold text-slate-900">Welcome</h1>
            <p className="mt-2 text-sm text-slate-500">Log in to Sabai.</p>
          </div>

          {/* Form */}
          <form
            className="space-y-4"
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
                  required
                  placeholder="you@example.com"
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

            <button
              type="submit"
              disabled={loading}
              className="flex w-full justify-center rounded-lg bg-violet-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
            >
              {loading ? "Signing in…" : "Continue"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

Login.getLayout = function getLayout(page: React.ReactElement) {
  return page;
};
