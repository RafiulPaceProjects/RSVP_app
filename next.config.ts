import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

const configDir = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  output: 'export',
  turbopack: {
    root: configDir,
  },
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  // headers() is not supported with static export.
  // iframe headers are configured in firebase.json instead.
};

export default nextConfig;
