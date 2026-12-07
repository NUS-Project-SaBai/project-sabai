import type { NextPageContext } from "next";

type ErrorPageProps = {
  statusCode?: number;
};

/** Fallback page for unmatched routes and server-rendered errors. */
export default function ErrorPage({ statusCode }: ErrorPageProps) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4">
      <div className="w-full max-w-md border border-border bg-card p-6 text-center">
        <p className="text-sm font-semibold text-muted-foreground">
          {statusCode ? `Error ${statusCode}` : "Unexpected error"}
        </p>
        <h1 className="mt-1 text-lg font-bold">An error has occurred!</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {statusCode === 404
            ? "The page you are looking for could not be found."
            : "Something went wrong while loading this page. Please try again."}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 inline-flex items-center justify-center min-h-11 bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Reload page
        </button>
      </div>
    </main>
  );
}

ErrorPage.getInitialProps = ({ res, err }: NextPageContext) => ({
  statusCode: res?.statusCode ?? err?.statusCode ?? 404,
});
