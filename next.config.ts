import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The home page reads this file at request time, so Vercel must ship it.
  outputFileTracingIncludes: {
    "/": ["./data/river_colour.json"],
  },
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
