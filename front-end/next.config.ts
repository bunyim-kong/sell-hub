import type { NextConfig } from "next";

const backendUrl = process.env.SELL_ROOM_BACKEND_URL ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  devIndicators: false,
  async redirects() {
    return ["/products", "/reports", "/stock-in"].map((path) => ({
      source: path,
      destination: "/admin" + path,
      permanent: false,
    }));
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: new URL("/api/:path*", backendUrl).href,
      },
    ];
  },
  experimental: {
    agentFeedback: true,
    useTypeScriptCli: false,
  },
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
