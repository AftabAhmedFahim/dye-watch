import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The home page and the case pages read this file at request time, so Vercel must ship it.
  // The keys are patterns, so the brackets in [id] need \\.
  outputFileTracingIncludes: {
    "/": ["./data/river_colour.json"],
    "/outlets/\\[id\\]": ["./data/river_colour.json"],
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
