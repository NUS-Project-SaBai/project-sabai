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

// Dev-only and lazily loaded, so it never ships in the production bundle.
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

/** Starts New Relic once the browser is idle so it never delays first paint. */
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

// Only the weights the UI uses. Khmer text falls through to Noto Sans Khmer.
const atkinsonHyperlegibleNext = Atkinson_Hyperlegible_Next({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const notoSansKhmer = Noto_Sans_Khmer({
  subsets: ["khmer"],
  // Most text is Latin, so don't preload 57 KB on every page; the font still
  // loads on the first Khmer glyph.
  preload: false,
});

export type NextPageWithLayout = NextPage & {
  getLayout?: (page: ReactElement) => ReactNode;
};

type AppPropsWithLayout = AppProps & {
  Component: NextPageWithLayout;
};

/** Keeps one broken page from unmounting the app. Mirrors `_error.tsx`. */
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
        <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-4">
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

  // Next.js reuses the page instance across /patient/1 -> /patient/2; keying
  // on the URL remounts it so the previous patient never flashes.
  const isPatientRoute = router.pathname.startsWith("/patient");

  const getLayout = Component.getLayout ?? withDefaultLayout;

  return (
    <AppErrorBoundary>
      <TooltipProvider delayDuration={300}>
        {getLayout(
          <>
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
      <ReactQueryDevtools />
    </AppErrorBoundary>
  );
}

export default trpc.withTRPC(App);
