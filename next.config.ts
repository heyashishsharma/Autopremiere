import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: [
    "@remotion/renderer",
    "@remotion/bundler",
    "remotion",
    "ffmpeg-static",
    "ffprobe-static",
    "hyperframes",
    "@hyperframes/core",
    "@hyperframes/sdk",
    "playwright-core",
    "esbuild"
  ],
  images: {
    unoptimized: true
  }
};

export default nextConfig;
