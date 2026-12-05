/** @type {import('next').NextConfig} */
// /api/* is proxied to the FastAPI orchestrator. Set BACKEND_URL when it is not on localhost:8000.
const BACKEND = process.env.BACKEND_URL || "http://127.0.0.1:8000";
module.exports = {
  reactStrictMode: true,
  poweredByHeader: false,
  agentRules: false,
  // Lessons from a live model can take 15-60s; the default dev proxy timeout (30s) would cut them off.
  experimental: { agentUpgrade: false, proxyTimeout: 180_000, optimizePackageImports: ["lucide-react", "motion"] },
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${BACKEND}/api/:path*` },
      { source: "/health", destination: `${BACKEND}/health` },
    ];
  },
};
