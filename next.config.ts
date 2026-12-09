import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  serverExternalPackages: ["@react-pdf/renderer"],
  images: { remotePatterns: [{ protocol: "https", hostname: "*.supabase.co" }] },
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
};
export default nextConfig;
