import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Full-width photos are Unsplash originals; next/image builds the srcset.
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
