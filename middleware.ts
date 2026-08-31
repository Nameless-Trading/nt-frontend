import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Force the prerendered HTML shell to always be revalidated. By default Next
// serves these static pages with `Cache-Control: s-maxage=31536000` (1 year),
// so Cloudflare/Safari kept serving a stale HTML shell that referenced old,
// no-longer-deployed chunk hashes — the app then failed to load until a hard
// refresh. next.config `headers()` can't override the cache-control Next sets
// for static pages, but middleware response headers can.
//
// The `matcher` excludes /_next/static (content-hashed, immutable — safe to
// cache forever), /_next/image, /api (the backend proxy), and favicon, so this
// only touches the small HTML documents.
export function middleware(_request: NextRequest) {
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "no-cache, must-revalidate");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|api|favicon.ico).*)"],
};
