import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // One self-contained server for the Docker image (runs on the DS2 IDT cluster).
  output: "standalone",
};

export default nextConfig;
