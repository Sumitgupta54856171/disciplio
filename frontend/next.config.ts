import type { NextConfig } from "next";

const apiOrigin = (process.env.API_ORIGIN ?? "http://127.0.0.1:3001/v1").replace(/\/$/, "");

const nextConfig: NextConfig = {
  output: "standalone",
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiOrigin}/:path*`,
      },
    ];
  },
};

export default nextConfig;
