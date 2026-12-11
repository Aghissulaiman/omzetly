import type { NextConfig } from "next";
import fs from "node:fs";
import path from "node:path";

function loadServiceEnv() {
  // Sumber env Supabase dari backend (service_omzetly/.env)
  const candidates = [
    path.resolve(process.cwd(), "../service_omzetly/.env"),
    path.resolve(process.cwd(), "service_omzetly/.env"),
  ];
  for (const file of candidates) {
    try {
      const raw = fs.readFileSync(file, "utf8");
      for (const line of raw.split(/\r?\n/)) {
        const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
        if (!m) continue;
        const [, k, v] = m;
        if (process.env[k] === undefined || process.env[k] === "") process.env[k] = v;
      }
    } catch {
      // ignore missing file
    }
  }
  // Map ke NEXT_PUBLIC_* agar tersedia di browser
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_URL) {
    process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.SUPABASE_URL;
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY && process.env.SUPABASE_ANON_KEY) {
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
  }
}
loadServiceEnv();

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
