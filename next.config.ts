import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactStrictMode: true,
  serverExternalPackages: ["newrelic"],
  // The referral PDF reads its fonts from disk at render time, which file
  // tracing cannot see, so ship them with that function explicitly.
  outputFileTracingIncludes: {
    "/api/referrals/[id]/pdf": ["./src/server/pdf/fonts/*.ttf"],
  },
  experimental: {
    optimizePackageImports: ["react-icons"],
  },
  async redirects() {
    // "/" used to render the whole shell and then redirect from an effect,
    // costing a hydration + extra client navigation before any page data.
    return [{ source: "/", destination: "/patient", permanent: false }];
  },
};

export default nextConfig;
