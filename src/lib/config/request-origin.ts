import { env, isSiteNoindex } from "@/lib/config/env";
import { headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";

/**
 * Production always uses the configured origin. On other builds (v2.5 item 4),
 * /llms.txt, /llms-full.txt and every "send to your AI" prompt point at the
 * host the reader is on: https://staging.example.com/llms.txt on the test site,
 * https://wanmo.ai/llms.txt in production. `env.siteOrigin` stays the
 * fallback and the canonical origin for SEO surfaces (sitemaps, canonical,
 * hreflang), which must NOT follow the request.
 *
 * Cache poisoning: /llms.txt is edge-cached (`s-maxage`), keyed by the URL
 * the browser asked for, not by X-Forwarded-Host. So:
 * - `host` wins over `x-forwarded-host` when it is an allowed public name
 *   (it IS the cache key); the forwarded value is only read when `host` is an
 *   internal name (pod IP, service DNS) or missing.
 * - Only this site's own apex and its subdomains, plus localhost, are ever
 *   echoed. Anything else, or anything malformed (CRLF, path, userinfo,
 *   scheme, bad port), falls back to `env.siteOrigin`.
 * - A public host is always https. `x-forwarded-proto: http` is honoured for
 *   localhost only, so a TLS-terminating hop never downgrades the links.
 */

type HeaderReader = Pick<Headers, "get">;

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const LABEL = "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?";
const HOST_RE = new RegExp(
  `^(?:${LABEL}(?:\\.${LABEL})*|\\[::1\\])(?::(\\d{1,5}))?$`,
);

/** First entry of a comma-joined proxy header, trimmed and lowercased. */
function first(value: string | null): string | undefined {
  const head = value?.split(",")[0]?.trim().toLowerCase();
  return head || undefined;
}

/** `hostname[:port]` when well formed, else undefined. */
function parseHost(raw: string | undefined) {
  if (!raw || raw.length > 255 || !HOST_RE.test(raw)) return undefined;
  const port = raw.match(HOST_RE)?.[1];
  if (port !== undefined && (Number(port) < 1 || Number(port) > 65535))
    return undefined;
  const hostname = port === undefined ? raw : raw.slice(0, -port.length - 1);
  return { host: raw, hostname };
}

/** The registrable apex of the configured site (example.com for staging.example.com). */
function apexOf(origin: string): string | undefined {
  try {
    const hostname = new URL(origin).hostname.toLowerCase();
    if (LOCAL_HOSTS.has(hostname) || /^[\d.]+$/.test(hostname)) return hostname;
    return hostname.split(".").slice(-2).join(".");
  } catch {
    return undefined;
  }
}

function allowed(hostname: string, apex: string | undefined): boolean {
  if (LOCAL_HOSTS.has(hostname)) return true;
  if (!apex) return false;
  return hostname === apex || hostname.endsWith(`.${apex}`);
}

/**
 * Normalized origin (no trailing slash) for a request's headers, or
 * `fallback` when no allowed, well-formed host is present.
 */
export function resolveSiteOriginFromHeaders(
  headersList: HeaderReader,
  fallback: string = env.siteOrigin,
): string {
  // Production discovery links must never reflect a proxy or preview host.
  if (!isSiteNoindex({ appUrl: fallback })) return new URL(fallback).origin;
  const apex = apexOf(fallback);
  const candidates = [
    first(headersList.get("host")),
    first(headersList.get("x-forwarded-host")),
  ];
  for (const candidate of candidates) {
    const parsed = parseHost(candidate);
    if (!parsed || !allowed(parsed.hostname, apex)) continue;
    const local = LOCAL_HOSTS.has(parsed.hostname);
    const proto =
      local && first(headersList.get("x-forwarded-proto")) !== "https"
        ? "http"
        : "https";
    return new URL(`${proto}://${parsed.host}`).origin;
  }
  return fallback.replace(/\/+$/, "");
}

/**
 * The current request's site origin in a Server Component or Route Handler.
 * Outside a request (unit tests, a script) `headers()` throws and this falls
 * back to `env.siteOrigin`. Next's own control-flow errors (the dynamic-usage
 * bailout during prerender) are rethrown, never swallowed, so a page that
 * reads this still opts out of static rendering instead of baking one host
 * into its HTML. Every page under the root layout is dynamic already (it
 * reads cookies).
 */
export async function getRequestSiteOrigin(): Promise<string> {
  try {
    return resolveSiteOriginFromHeaders(await headers());
  } catch (error) {
    unstable_rethrow(error);
    return env.siteOrigin;
  }
}
