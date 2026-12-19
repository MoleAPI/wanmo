import { withSerwist } from "@serwist/turbopack";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { version as packageVersion } from "./package.json";
import { pathnames } from "./src/i18n/routing";
import { LOCALES } from "./src/lib/config/constants";
import { env } from "./src/lib/config/env";

const localePattern = `/:locale(${LOCALES.join("|")})`;

const statusTarget = env.statusUrl.startsWith("/")
  ? null
  : new URL(env.statusUrl);
const statusHost =
  statusTarget?.pathname === "/" && statusTarget.origin !== env.siteOrigin
    ? ([
        { type: "host", value: statusTarget.hostname.replaceAll(".", "\\.") },
      ] as const)
    : [];

const nextConfig: NextConfig = {
  agentRules: false,
  // Turbopack reuses chunk filenames across builds with different bytes; the
  // commit stamp makes an old page fetch its own chunks.
  deploymentId: process.env.NEXT_DEPLOYMENT_ID,
  // Kept out of the served assets by the patched adapter, uploaded to GlitchTip.
  productionBrowserSourceMaps: true,
  // CI typechecks separately; inside next build it cost ~2.5 min per deploy.
  typescript: { ignoreBuildErrors: true },
  env: {
    NEXT_PUBLIC_BUILD_DATE: new Date().toISOString().slice(0, 10),
    // env.appVersion's fallback; only this string reaches the bundle.
    NEXT_PUBLIC_PACKAGE_VERSION: packageVersion,
  },
  turbopack: {
    // GlitchTip matches stacks to source maps by these ids.
    debugIds: true,
    resolveAlias: {
      // wasmoon probes node builtins; browser bundles get an empty stub.
      module: { browser: "./src/lib/empty-module.ts" },
      // Unresolvable runtime worker URL; only installOpfsSAHPoolVfs is used.
      "./sqlite3-worker1.mjs": { browser: "./src/lib/empty-module.ts" },
    },
  },
  // Bundling satori rewrites harfbuzz's wasm path to "/ROOT" and every badge 500s.
  serverExternalPackages: ["wasmoon", "sharp", "unpdf", "satori"],
  // The SW route bundles with esbuild at request time, which the tracer misses.
  outputFileTracingIncludes: {
    "/sw-worker/**": [
      "./node_modules/esbuild/**/*",
      "./node_modules/@esbuild/**/*",
      "./node_modules/serwist/**/*",
      "./node_modules/@serwist/**/*",
      "./node_modules/idb/**/*",
    ],
  },
  experimental: {
    // Standalone never embeds them; the Dockerfile sets them aside for upload.
    serverSourceMaps: true,
    turbopackFileSystemCacheForBuild: true,
    // TypeScript 7 has no JS compiler API.
    useTypeScriptCli: true,
  },
  images: {
    formats: ["image/webp"],
    qualities: [10, 25, 50, 75, 90, 100],
    minimumCacheTTL: 60 * 60 * 24,
    // Badge previews carry a query string, which Next refuses unless declared.
    localPatterns: [
      { pathname: "/api/ops/badge/**" },
      { pathname: "/images/**" },
    ],
    // Badge previews are SVG; the CSP sandboxes them.
    dangerouslyAllowSVG: true,
    contentSecurityPolicy:
      "default-src 'self'; script-src 'none'; sandbox; style-src 'unsafe-inline';",
  },
  async redirects() {
    const chineseLocale = "/:locale(zh-CN|zh-TW)";
    const legacyChinesePaths = [
      ["/moxing", "/models"],
      ["/moxing/:slug+", "/models/:slug+"],
      ["/dingjia", "/pricing"],
      ["/paihangbang", "/rankings"],
      ["/duibi", "/compare"],
      ["/duibi/:slugs+", "/compare/:slugs+"],
      ["/zhuangtai", "/status"],
      ["/denglu", "/login"],
      ["/wangji-mima", "/forgot-password"],
      ["/chongzhi", "/reset"],
      ["/shouquan", "/consent"],
      ["/lixian", "/offline"],
      ["/zhuce", "/register"],
      ["/kongzhitai", "/dashboard"],
      ["/changshang-tubiao", "/vendor-icons"],
      ["/lingpai", "/token"],
      ["/rizhi", "/logs"],
      ["/jiefei", "/billing"],
      ["/tuiguang", "/affiliate"],
      ["/lipinka", "/gift-cards"],
      ["/shezhi", "/settings"],
      ["/boke", "/blog"],
      ["/boke/:slug", "/blog/:slug"],
      ["/tuxiang", "/image"],
      ["/tuxiang/:id", "/image/:id"],
      ["/tongyi", "/consents"],
      ["/duihua", "/chat"],
      ["/fangjian/:roomId", "/room/:roomId"],
      ["/duihua/yushezhi", "/chat/presets"],
      ["/duihua/kapian", "/chat/cards"],
      ["/duihua/tigongshang", "/chat/providers"],
      ["/duihua/:convId", "/chat/:convId"],
      ["/yinsi", "/privacy"],
      ["/tiaokuan", "/terms"],
      ["/tuikuan", "/refund"],
      ["/shiyong-zhengce", "/aup"],
      ["/falv-shengming", "/impressum"],
    ];
    const guideSlug = ":slug((?!chat$|platform$|integrations$|skills$|mcp$)[^/]+)";
    const comparison =
      ":product(nano-gpt|portkey|megallm|risuai|litellm|openrouter|janitorai|character-ai|sillytavern|chub|marinara|lumiverse|librechat|open-webui|agnai|spicychat)";
    const oldPosts = (blog: string) => [
      [`${blog}/unorouter-vs-${comparison}`, `${blog}/wanmo-vs-:product`],
      [`${blog}/how-to-connect-unorouter-to-nevika`, "/docs/integrations"],
      [`${blog}/:slug(featured-on|qronos-joins-partners|agent-ready)`, blog],
    ];
    // Old asset and guide URLs stay alive for hotlinks and indexed pages.
    return [
      ...["", localePattern].map((prefix) => ({
        source: `${prefix}/image/:id?`,
        destination: `${prefix ? "/:locale" : ""}/create?tab=image`,
        statusCode: 301,
      })),
      ...Object.entries(pathnames["/image"])
        .filter(([, path]) => path !== "/image")
        .map(([locale, path]) => ({
          source: `/${locale}${path}/:id?`,
          destination: `/${locale}/create?tab=image`,
          statusCode: 301,
        })),
      ...legacyChinesePaths.map(([source, destination]) => ({
        source: chineseLocale + source,
        destination: "/:locale" + destination,
        permanent: true,
      })),
      {
        source: "/icons/:path*",
        destination: "/images/icons/:path*",
        permanent: true,
      },
      {
        source: "/badges/:path*",
        destination: "/images/badges/:path*",
        permanent: true,
      },
      { source: "/docs", destination: "/docs/platform", permanent: true },
      {
        source: `${localePattern}/docs`,
        destination: "/:locale/docs/platform",
        permanent: true,
      },
      ...["", localePattern].flatMap((prefix) => {
        const locale = prefix ? "/:locale" : "";
        return [
          ...oldPosts("/blog"),
          ["/docs/:guide(dify|nevika)", "/docs/integrations"],
          ["/docs/integrations/:guide(dify|nevika|mcp)", "/docs/integrations"],
        ].map(([source, destination]) => ({
          source: `${prefix}${source}`,
          destination: `${locale}${destination}`,
          permanent: true,
        }));
      }),
      ...Object.entries(pathnames["/blog"])
        .filter(([, blog]) => blog !== "/blog")
        .flatMap(([locale, blog]) =>
          oldPosts(encodeURI(blog)).map(([source, destination]) => ({
            source: `/${locale}${source}`,
            destination: `/${locale}${destination}`,
            permanent: true,
          })),
        ),
      {
        source: `/docs/${guideSlug}`,
        destination: "/docs/integrations/:slug",
        permanent: true,
      },
      {
        source: `${localePattern}/docs/${guideSlug}`,
        destination: "/:locale/docs/integrations/:slug",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      // iOS Safari probes these root paths regardless of the link tag.
      {
        source: "/apple-touch-icon.png",
        destination: "/images/icons/apple-icon.png",
      },
      {
        source: "/apple-touch-icon-precomposed.png",
        destination: "/images/icons/apple-icon.png",
      },
      ...(statusHost.length
        ? [
            {
              source: "/",
              has: [...statusHost],
              destination: `/${LOCALES[0]}/status`,
            },
            {
              source: localePattern,
              has: [...statusHost],
              destination: "/:locale/status",
            },
          ]
        : []),
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          ...Object.entries(env.siteNoindexHeaders).map(([key, value]) => ({ key, value })),
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
      {
        source: "/api/:domain(auth|billing|ai)/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        source: "/api/ops/logs/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=2592000, stale-while-revalidate=86400",
          },
        ],
      },
      // A cached SW serves a stale precache manifest that 404s after a deploy.
      {
        source: "/sw-worker/:path*",
        headers: [{ key: "Cache-Control", value: "no-store, must-revalidate" }],
      },
    ];
  },
};

const withNextIntl = createNextIntlPlugin({
  experimental: {
    createMessagesDeclaration: ["./public/i18n/de.json"],
    // Precompiled ICU: smaller pages, and a bad key fails the build.
    messages: {
      format: "json",
      path: "./public/i18n",
      locales: "infer",
      precompile: true,
    },
  },
});

export default withNextIntl(withSerwist(nextConfig));
