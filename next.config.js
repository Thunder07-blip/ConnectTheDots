/** @type {import('next').NextConfig} */
// /api/* is proxied to the FastAPI orchestrator. Set BACKEND_URL when it is not on localhost:8000.
const BACKEND = process.env.BACKEND_URL || "http://localhost:8000";
module.exports = {
  reactStrictMode: true,
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
  async rewrites() { return [{ source: "/api/:path*", destination: `${BACKEND}/api/:path*` }]; },
};
