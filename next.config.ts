import type { NextConfig } from "next";

// The browser only ever talks to this app's own origin at /api/*; Next.js
// proxies those requests to the backend server-side. This keeps every fetch
// same-origin, which avoids cross-site request failures in iOS Safari (its
// tracking/ITP protections reject cross-site fetches to a different eTLD+1 —
// nt-backend-production.up.railway.app vs namelesstrading.com — even though
// Chrome allows them with valid CORS).
const BACKEND_ORIGIN = (
  process.env.BACKEND_ORIGIN ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "http://127.0.0.1:8000"
).replace(/\/$/, "");

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${BACKEND_ORIGIN}/:path*`,
      },
    ];
  },
};

export default nextConfig;
