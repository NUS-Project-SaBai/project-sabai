import * as trpcNext from "@trpc/server/adapters/next";
import { createContext } from "@/server/context";
import { appRouter } from "@/server/routers/_app";

export const config = {
  api: {
    bodyParser: false, // Disable Next.js's default body parser to handle multipart/form-data
  },
};

export default trpcNext.createNextApiHandler({
  router: appRouter,
  createContext,
  onError({ error }) {
    if (error.code === "INTERNAL_SERVER_ERROR") {
      // Local fallback; the tracing middleware in src/server/trpc.ts reports
      // these to New Relic.
      console.error("Something went wrong", error);
    }
  },
});
