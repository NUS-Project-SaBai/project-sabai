import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactStrictMode: true,
  serverExternalPackages: ["newrelic"],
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
