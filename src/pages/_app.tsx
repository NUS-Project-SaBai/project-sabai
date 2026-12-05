import "@/styles/globals.css";
import type { AppProps } from "next/app";
import type { NextPage } from "next";
import dynamic from "next/dynamic";
import {
  Component,
  useEffect,
  type ErrorInfo,
  type ReactElement,
  type ReactNode,
} from "react";
import { trpc } from "@/utils/trpc";
import { useRouter } from "next/router";
import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import { Toaster } from "react-hot-toast";
import { Atkinson_Hyperlegible_Next, Noto_Sans_Khmer } from "next/font/google";
import { initializeNewRelicBrowser } from "@/lib/newRelicBrowser";
import { TooltipProvider } from "@/components/ui/tooltip";

// Dev-only, and lazily loaded so the devtools code never blocks first paint
// or ships in the first-load bundle.
const ReactQueryDevtools =
  process.env.NODE_ENV !== "production"
    ? dynamic(
        () =>
          import("@tanstack/react-query-devtools").then(
            (mod) => mod.ReactQueryDevtools,
          ),
        { ssr: false },
      )
    : () => null;

/**
 * New Relic is observability-only, so starting its browser agent must never
 * delay first paint, hydration, or the initial data fetches. Wait until the
 * browser is idle (or a short fallback timeout) before loading the agent.
 */
function useDeferredNewRelicInit() {
  useEffect(() => {
    const start = () => {
      void initializeNewRelicBrowser().catch((error: unknown) => {
        console.error("New Relic browser agent failed to initialize", error);
      });
    };

    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(start, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }

    const id = window.setTimeout(start, 1500);
    return () => window.clearTimeout(id);
  }, []);
}

/**
 * Atkinson Hyperlegible Next is the app's primary typeface. Its letterforms
 * are drawn to stay distinguishable at small sizes and at a glance (IDs,
 * dosages, low-vision readers). Only the four weights the UI actually uses
 * ship: 400 body, 500 medium, 600 semibold labels/buttons, 700 headings.
 * Latin + Latin-ext only — Khmer falls through to Noto Sans Khmer below.
 */
const atkinsonHyperlegibleNext = Atkinson_Hyperlegible_Next({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

/**
 * Atkinson has no Khmer glyphs, so Khmer text falls through to this
 * self-hosted face (or the system Khmer faces in the font stack). Only the
 * Khmer subset is loaded; Latin text keeps rendering in Atkinson.
 */
const notoSansKhmer = Noto_Sans_Khmer({
  subsets: ["khmer"],
  // Patient names are mostly Latin; preloading a 57 KB Khmer font on every
  // page (including /login) delays the critical path. It still loads on first
  // Khmer glyph via font-display: swap.
  preload: false,
});

export type NextPageWithLayout = NextPage & {
  getLayout?: (page: ReactElement) => ReactNode;
};

type AppPropsWithLayout = AppProps & {
  Component: NextPageWithLayout;
};

/**
 * Catches render-time exceptions so one broken page cannot unmount the whole
 * app. The fallback mirrors `_error.tsx` and keeps the same recovery action.
 */
class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Unhandled render error", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <h1 className="text-2xl font-bold text-slate-900">
              An error has occurred!
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Something went wrong while rendering this page. Reload to try
              again.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
            >
              Reload page
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}

function App({ Component, pageProps }: AppPropsWithLayout) {
  const router = useRouter();

  useDeferredNewRelicInit();

  /**
   * Force remounts only for patient routes to avoid stale-detail flashes when
   * navigating between dynamic patient pages (e.g. /patient/1 -> /patient/2).
   *
   * Why this is here:
   * - Next.js may reuse the same page instance between dynamic route param
   *   changes, which can briefly show previous patient content.
   * - A route-scoped `key` makes React unmount/remount the patient page so
   *   local state and previous render output are reset immediately.
   *
   * Scope:
   * - Applied only to routes under `/patient*`.
   * - Other routes keep normal behavior and are not force-remounted.
   */
  const isPatientRoute = router.pathname.startsWith("/patient");

  const getLayout = Component.getLayout ?? withDefaultLayout;

  return (
    <AppErrorBoundary>
      <TooltipProvider delayDuration={300}>
        {getLayout(
          <>
            {/* Set on :root */}
            <style jsx global>{`
              :root {
                --font-khmer: ${notoSansKhmer.style.fontFamily};
                --font-atkinson: ${atkinsonHyperlegibleNext.style.fontFamily};
              }
            `}</style>
            <Component
              {...pageProps}
              key={isPatientRoute ? router.asPath : undefined}
            />
            <Toaster />
          </>,
        )}
      </TooltipProvider>
      {process.env.NODE_ENV !== "production" && <ReactQueryDevtools />}
    </AppErrorBoundary>
  );
}

export default trpc.withTRPC(App);
