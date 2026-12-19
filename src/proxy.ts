import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { env } from "./lib/config/env";
import { privateRoutes, routing } from "./i18n/routing";
import { PERSONAL_COOKIES, SERVER_URL_KEY } from "./lib/config/constants";

// Cloudflare serves stale only when the origin allows it; Next keeps a header set here.
function isDocument(request: NextRequest): boolean {
  if (request.method !== "GET") return false;
  // Next strips the RSC header and _rsc param before middleware; flight fetches never ask for HTML.
  return request.headers.get("accept")?.includes("text/html") ?? false;
}

const privatePaths = new Set<string>([
  ...privateRoutes.static,
  ...privateRoutes.noindex,
  ...privateRoutes.dynamicParents.map((route) => route.split("/[")[0]),
]);

const intlMiddleware = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  request.headers.set(SERVER_URL_KEY, request.url);
  if (env.siteNoindex && request.nextUrl.pathname.startsWith("/sitemaps/"))
    return new NextResponse(null, { status: 404, headers: env.siteNoindexHeaders });
  const discovery =
    /^\/(?:robots\.txt|sitemap\.xml|sitemaps\/[^/]+)$/.test(
      request.nextUrl.pathname,
    );
  const feed =
    request.nextUrl.pathname.startsWith("/.well-known/") ||
    request.nextUrl.pathname.endsWith("/blog/feed.xml") ||
    /^\/llms(?:-full)?\.txt$/.test(request.nextUrl.pathname);
  if (feed && env.siteNoindex)
    return new NextResponse(null, { status: 404, headers: env.siteNoindexHeaders });
  const response =
    discovery || feed ? NextResponse.next() : intlMiddleware(request);
  for (const [name, value] of Object.entries(env.siteNoindexHeaders))
    response.headers.set(name, value);
  if (discovery || feed) return response;
  // Localized URLs are rewritten to their internal route before rendering.
  const rewrite = response.headers.get("x-middleware-rewrite");
  const pathname = rewrite ? new URL(rewrite).pathname : request.nextUrl.pathname;
  const route = pathname.replace(/^\/[^/]+/, "");
  if (
    privatePaths.has(route) ||
    privatePaths.has("/" + route.split("/")[1]) ||
    request.headers.has("authorization") ||
    PERSONAL_COOKIES.some((name) => request.cookies.has(name))
  ) {
    response.headers.set("Cache-Control", "private, no-store");
  } else if (response.status === 200 && isDocument(request)) {
    if (
      route === "/pricing" ||
      route === "/models" ||
      route.startsWith("/models/")
    ) {
      response.headers.set("Cache-Control", "public, max-age=0, must-revalidate");
      return response;
    }
    response.headers.set(
      "Cache-Control",
      "public, max-age=0, stale-while-revalidate=600, stale-if-error=86400",
    );
  }
  return response;
}

// Omitting .js is deliberate: an excluded chunk gets locale-rewritten and 404s.
export const config = {
  matcher: [
    "/robots.txt",
    "/sitemap.xml",
    "/sitemaps/:path*",
    "/llms.txt",
    "/llms-full.txt",
    "/:locale/blog/feed.xml",
    "/.well-known/mcp.json",
    "/.well-known/mcp/server-card.json",
    "/.well-known/agent-card.json",
    "/.well-known/agent-skills/index.json",
    "/.well-known/api-catalog",
    "/((?!trpc|_vercel|ingest|listed-on|_next/|api/|sqlocal/|sw-worker/|\\.well-known|openapi\\.json|.*\\.(?:ico|png|jpg|jpeg|svg|webp|avif|gif|css|map|txt|xml|json|woff|woff2|ttf|otf|eot|mp4|webm|pdf|lua)).*)",
  ],
};
