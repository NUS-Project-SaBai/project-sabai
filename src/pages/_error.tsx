import type { NextPageContext } from "next";

type ErrorPageProps = {
  statusCode?: number;
};

/**
 * Next.js's fallback page for unmatched routes and server-rendered errors.
 * Styled to match the rest of the app so a 404 or 500 still looks intentional,
 * and always offers the same recovery action: reload the page.
 */
export default function ErrorPage({ statusCode }: ErrorPageProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-wide text-emerald-600">
          {statusCode ? `Error ${statusCode}` : "Unexpected error"}
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">
          An error has occurred!
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          {statusCode === 404
            ? "The page you are looking for could not be found."
            : "Something went wrong while loading this page. Please try again."}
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

ErrorPage.getInitialProps = ({ res, err }: NextPageContext) => {
  const statusCode = res?.statusCode ?? err?.statusCode ?? 404;
  return { statusCode };
};
