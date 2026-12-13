import type { NextConfig } from "next";

// shortcut: defaults to the local FastAPI dev server. Next bakes rewrite
// destinations into the build output, so set API_URL at build time (not just
// at runtime) when deploying.
const apiUrl = process.env.API_URL ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  // Proxy the backend so the browser stays same-origin and needs no CORS setup.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/:path*` }];
  },
  images: {
    // Full-width photos are Unsplash originals, as on the landing page.
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
  cacheComponents: true,
  partialPrefetching: true,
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
