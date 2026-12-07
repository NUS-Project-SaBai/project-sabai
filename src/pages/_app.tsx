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
import { Toaster } from "@/components/ui/sonner";
import {
  Atkinson_Hyperlegible_Mono,
  Atkinson_Hyperlegible_Next,
  Noto_Sans_Khmer,
} from "next/font/google";
import { initializeNewRelicBrowser } from "@/lib/newRelicBrowser";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SessionProvider } from "@/lib/context/SessionContext";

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

// Patient IDs and codes: the mono cut keeps 0/O and 1/l/I apart in columns.
const atkinsonHyperlegibleMono = Atkinson_Hyperlegible_Mono({
  weight: ["400", "600"],
  subsets: ["latin"],
  display: "swap",
  preload: false,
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

/**
 * Keeps one broken page from unmounting the app. Mirrors `_error.tsx`.
 * Navigating elsewhere (a new `resetKey`) renders the new page again.
 */
class AppErrorBoundary extends Component<
  { children: ReactNode; resetKey: string },
  { hasError: boolean; resetKey: string }
> {
  state = { hasError: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  static getDerivedStateFromProps(
    props: { resetKey: string },
    state: { resetKey: string },
  ) {
    return props.resetKey === state.resetKey
      ? null
      : { hasError: false, resetKey: props.resetKey };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Unhandled render error", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-dvh items-center justify-center bg-background px-4">
          <div className="w-full max-w-md border border-border bg-card p-6 text-center">
            <h1 className="text-lg font-bold">An error has occurred!</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Something went wrong while rendering this page. Reload to try
              again.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center justify-center bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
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
    // The session outlives a crashed page, so sign-out and expiry still work.
    <SessionProvider>
      <AppErrorBoundary resetKey={router.asPath}>
        <TooltipProvider delayDuration={300}>
          {getLayout(
            <>
              <style jsx global>{`
                :root {
                  --font-khmer: ${notoSansKhmer.style.fontFamily};
                  --font-atkinson: ${atkinsonHyperlegibleNext.style.fontFamily};
                  --font-atkinson-mono: ${atkinsonHyperlegibleMono.style.fontFamily};
                }
              `}</style>
              <Component
                {...pageProps}
                key={isPatientRoute ? router.asPath : undefined}
              />
              <Toaster position="bottom-right" richColors closeButton />
            </>,
          )}
        </TooltipProvider>
        <ReactQueryDevtools />
      </AppErrorBoundary>
    </SessionProvider>
  );
}

export default trpc.withTRPC(App);
