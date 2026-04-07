import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  // headers() is not supported with static export —
  // iframe headers are set in firebase.json instead.
};

export default nextConfig;
