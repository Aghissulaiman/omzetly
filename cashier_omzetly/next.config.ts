import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  async redirects() {
    return [
      // These standalone report pages now live on the dashboard.
      { source: "/modules/sales", destination: "/dashboard", permanent: false },
      {
        source: "/modules/reports-daily",
        destination: "/dashboard",
        permanent: false,
      },
      {
        source: "/modules/reports-top-products",
        destination: "/dashboard",
        permanent: false,
      },
    ];
  },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  typedRoutes: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
