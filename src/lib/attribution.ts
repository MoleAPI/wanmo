import type {
  AttributionPayloadBody,
  AttributionTouchBody,
} from "@/lib/api/typebox/auth";
import {
  AFF_CODE_KEY,
  ATTRIBUTION_COOKIE,
  ATTRIBUTION_MAX_AGE,
} from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { dayjs } from "@/lib/utils/format/date";
import { t, type Static } from "elysia";

/**
 * First/last-touch marketing attribution (spec "wanmo_attr" v1).
 *
 * Invariants, each covered by src/lib/attribution.test.ts:
 * - `first` is write-once. A later visit never rewrites it.
 * - `last` moves only on a visit carrying a utm_*, an ad click id, or a
 *   referrer outside our own domains. Internal navigation and direct
 *   revisits leave it alone.
 * - `landing_path` is a pathname only. Query and hash never get stored, they
 *   can carry ?code= / ?token=.
 * - Nothing here touches the address bar: Umami loads after us and reads the
 *   utm_* itself.
 */

/** Ad click ids in priority order: the first one present wins. */
export const attributionClickIdType = t.Union([
  t.Literal("gclid"),
  t.Literal("fbclid"),
  t.Literal("rdt_cid"),
  t.Literal("ttclid"),
  t.Literal("msclkid"),
  t.Literal("twclid"),
  t.Literal("li_fat_id"),
]);
export type AttributionClickIdType = Static<typeof attributionClickIdType>;
export const CLICK_ID_PRIORITY: readonly AttributionClickIdType[] =
  attributionClickIdType.anyOf.map((schema) => schema.const);

export const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
] as const;

/** A sanitized touch: every field present, strings possibly empty. */
export type AttributionTouch = Required<AttributionTouchBody>;

export type AttributionCookie = {
  v: 1;
  first: AttributionTouch;
  last: AttributionTouch;
};

export const ATTRIBUTION_LIMITS = {
  utm_source: 64,
  utm_medium: 64,
  utm_campaign: 128,
  utm_content: 128,
  utm_term: 128,
  click_id: 128,
  referrer_host: 128,
  click_id_type: 16,
  landing_path: 256,
} as const;

/** Upper bound for the OAuth `attr` query parameter, in UTF-8 bytes. */
export const ATTRIBUTION_QUERY_MAX_BYTES = 1500;
// Browsers drop a cookie over ~4096 bytes silently; stay well under it.
const COOKIE_MAX_BYTES = 3800;

// ASCII control characters (< 0x20) and DEL.
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g;

function clampChars(value: string, max: number): string {
  const chars = Array.from(value);
  return chars.length > max ? chars.slice(0, max).join("").trimEnd() : value;
}

/** Strips control chars, trims, optionally lowercases, clamps by code point. */
export function sanitizeAttributionText(
  value: unknown,
  max: number,
  lowercase = false,
): string {
  if (typeof value !== "string") return "";
  const cleaned = value.replace(CONTROL_CHARS, "").trim();
  return clampChars(lowercase ? cleaned.toLowerCase() : cleaned, max);
}

export function sanitizeClickIdType(
  value: unknown,
): AttributionClickIdType | "" {
  const type = sanitizeAttributionText(
    value,
    ATTRIBUTION_LIMITS.click_id_type,
    true,
  );
  return CLICK_ID_PRIORITY.find((id) => id === type) ?? "";
}

/** Pathname only: query and hash stripped, one leading slash, <= 256 chars. */
export function sanitizeLandingPath(value: unknown): string {
  if (typeof value !== "string") return "";
  let path = value.replace(CONTROL_CHARS, "").trim();
  if (/^[a-z][a-z\d+.-]*:\/\//i.test(path)) {
    try {
      path = new URL(path).pathname;
    } catch {
      return "";
    }
  }
  const cut = path.search(/[?#]/);
  if (cut >= 0) path = path.slice(0, cut);
  if (!path) return "";
  path = `/${path.replace(/^\/+/, "")}`;
  return clampChars(path, ATTRIBUTION_LIMITS.landing_path);
}

/** Host of a referrer URL (or a bare host), lowercased, <= 128 chars. */
export function sanitizeReferrerHost(value: unknown): string {
  if (typeof value !== "string") return "";
  const raw = value.replace(CONTROL_CHARS, "").trim();
  if (!raw) return "";
  let host = "";
  for (const candidate of [raw, `https://${raw}`]) {
    try {
      host = new URL(candidate).hostname;
      break;
    } catch {
      // try the next form
    }
  }
  return sanitizeAttributionText(
    host.replace(/\.$/, ""),
    ATTRIBUTION_LIMITS.referrer_host,
    true,
  );
}

function sanitizeSeenAt(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : 0;
}

/** Normalizes any object into a touch. Unknown or wrong-typed fields become empty. */
export function sanitizeTouch(raw: unknown): AttributionTouch {
  const r: Record<string, unknown> =
    raw && typeof raw === "object" ? { ...raw } : {};
  const clickIdType = sanitizeClickIdType(r.click_id_type);
  return {
    utm_source: sanitizeAttributionText(
      r.utm_source,
      ATTRIBUTION_LIMITS.utm_source,
      true,
    ),
    utm_medium: sanitizeAttributionText(
      r.utm_medium,
      ATTRIBUTION_LIMITS.utm_medium,
      true,
    ),
    utm_campaign: sanitizeAttributionText(
      r.utm_campaign,
      ATTRIBUTION_LIMITS.utm_campaign,
    ),
    utm_content: sanitizeAttributionText(
      r.utm_content,
      ATTRIBUTION_LIMITS.utm_content,
    ),
    utm_term: sanitizeAttributionText(r.utm_term, ATTRIBUTION_LIMITS.utm_term),
    click_id_type: clickIdType,
    // An id without a known type cannot be matched to a network; drop both.
    click_id: clickIdType
      ? sanitizeAttributionText(r.click_id, ATTRIBUTION_LIMITS.click_id)
      : "",
    landing_path: sanitizeLandingPath(r.landing_path),
    referrer_host: sanitizeReferrerHost(r.referrer_host),
    seen_at: sanitizeSeenAt(r.seen_at),
  };
}

/** The registrable part of a host, e.g. staging.example.com -> example.com. */
export function apexHost(hostname: string): string {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (!host.includes(".") || /^[\d.]+$/.test(host) || host.includes(":"))
    return host;
  return host.split(".").slice(-2).join(".");
}

/** Our own domains (site apex incl. subdomains, gateway apex, current host). */
export function ownAttributionHosts(currentHostname: string): string[] {
  const hosts = [
    apexHost(new URL(env.siteOrigin).hostname),
    apexHost(new URL(env.apiOrigin).hostname),
    currentHostname.toLowerCase(),
  ].filter(Boolean);
  return [...new Set(hosts)];
}

export function isOwnHost(host: string, ownHosts: readonly string[]): boolean {
  if (!host) return false;
  return ownHosts.some((own) => host === own || host.endsWith(`.${own}`));
}

export type AttributionVisit = {
  /** `location.pathname` */
  pathname: string;
  /** `location.search`, with or without the leading `?` */
  search: string;
  /** `document.referrer`, or "" when it does not describe this visit */
  referrer: string;
  ownHosts: readonly string[];
  /** Unix seconds */
  now: number;
};

/**
 * The touch this visit describes, and whether it carries a marketing signal
 * (utm_*, click id or external referrer) strong enough to move `last`.
 */
export function extractVisitTouch(visit: AttributionVisit): {
  touch: AttributionTouch;
  hasSignal: boolean;
} {
  const params = new URLSearchParams(visit.search);
  const clickIdType =
    CLICK_ID_PRIORITY.find(
      (id) =>
        sanitizeAttributionText(params.get(id), ATTRIBUTION_LIMITS.click_id) !==
        "",
    ) ?? "";
  const referrerHost = sanitizeReferrerHost(visit.referrer);
  const touch = sanitizeTouch({
    utm_source: params.get("utm_source"),
    utm_medium: params.get("utm_medium"),
    utm_campaign: params.get("utm_campaign"),
    utm_content: params.get("utm_content"),
    utm_term: params.get("utm_term"),
    click_id_type: clickIdType,
    click_id: clickIdType ? params.get(clickIdType) : "",
    landing_path: visit.pathname,
    referrer_host: isOwnHost(referrerHost, visit.ownHosts) ? "" : referrerHost,
    seen_at: visit.now,
  });
  const hasSignal =
    UTM_KEYS.some((key) => touch[key] !== "") ||
    touch.click_id !== "" ||
    touch.referrer_host !== "";
  return { touch, hasSignal };
}

/**
 * The cookie to write after this visit, or null when nothing changes.
 * `first` is kept whenever one exists; `last` moves only on a signal.
 */
export function mergeAttribution(
  existing: AttributionCookie | null,
  visit: { touch: AttributionTouch; hasSignal: boolean },
): AttributionCookie | null {
  if (!existing) return { v: 1, first: visit.touch, last: visit.touch };
  if (!visit.hasSignal) return null;
  return { v: 1, first: existing.first, last: visit.touch };
}

/** Parses a raw cookie value. Null on anything missing or malformed, never throws. */
export function parseAttributionCookie(
  raw: string | null | undefined,
): AttributionCookie | null {
  if (!raw) return null;
  try {
    let text = raw;
    try {
      text = decodeURIComponent(raw);
    } catch {
      // not percent-encoded
    }
    const value: unknown = JSON.parse(text);
    if (!value || typeof value !== "object") return null;
    const obj: Record<string, unknown> = { ...value };
    if (obj.v !== 1 || !obj.first || typeof obj.first !== "object") return null;
    const first = sanitizeTouch(obj.first);
    const last =
      obj.last && typeof obj.last === "object"
        ? sanitizeTouch(obj.last)
        : first;
    return { v: 1, first, last };
  } catch {
    return null;
  }
}

export function cookieValue(
  cookieString: string,
  name: string,
): string | undefined {
  for (const part of cookieString.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return undefined;
}

function documentCookie(): string {
  try {
    if (typeof document === "undefined") return "";
    const cookie: unknown = document.cookie;
    return typeof cookie === "string" ? cookie : "";
  } catch {
    return "";
  }
}

/** Reads `wanmo_attr` from `document.cookie` (or the given string). Never throws. */
export function readAttributionCookie(
  cookieString: string = documentCookie(),
): AttributionCookie | null {
  try {
    return parseAttributionCookie(
      cookieValue(cookieString, ATTRIBUTION_COOKIE),
    );
  } catch {
    return null;
  }
}

function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

const TRIMMABLE_FIELDS = ["utm_content", "utm_term", "utm_campaign"] as const;

/** Percent-encoded cookie value, shrunk to fit a browser cookie, or null. */
export function encodeAttributionCookie(
  value: AttributionCookie,
): string | null {
  let current = value;
  for (const limit of [Infinity, 32, 0]) {
    if (limit !== Infinity) {
      const shrink = (touch: AttributionTouch): AttributionTouch => {
        const next = { ...touch };
        for (const field of TRIMMABLE_FIELDS)
          next[field] = clampChars(next[field], limit);
        return next;
      };
      current = { v: 1, first: shrink(value.first), last: shrink(value.last) };
    }
    const encoded = encodeURIComponent(JSON.stringify(current));
    if (byteLength(`${ATTRIBUTION_COOKIE}=${encoded}`) <= COOKIE_MAX_BYTES)
      return encoded;
  }
  return null;
}

/** The full `document.cookie` assignment string, or null when it cannot fit. */
export function buildAttributionCookieString(
  value: AttributionCookie,
  secure: boolean,
): string | null {
  const encoded = encodeAttributionCookie(value);
  if (encoded === null) return null;
  return `${ATTRIBUTION_COOKIE}=${encoded}; Path=/; Max-Age=${ATTRIBUTION_MAX_AGE}; SameSite=Lax${secure ? "; Secure" : ""}`;
}

/**
 * Runs one capture against the live page. `useReferrer` is false after the
 * first capture of a page load: a client-side navigation keeps the landing
 * page's `document.referrer`, and replaying it would move `last` on every
 * internal click. Returns what was written, or null. Never throws, and never
 * touches the URL.
 */
export function captureAttribution(options: {
  useReferrer: boolean;
}): AttributionCookie | null {
  try {
    if (typeof window === "undefined" || typeof document === "undefined")
      return null;
    const { location } = window;
    const visit = extractVisitTouch({
      pathname: location.pathname,
      search: location.search,
      referrer: options.useReferrer ? document.referrer || "" : "",
      ownHosts: ownAttributionHosts(location.hostname),
      now: dayjs().unix(),
    });
    const next = mergeAttribution(readAttributionCookie(), visit);
    if (!next) return null;
    const cookie = buildAttributionCookieString(
      next,
      location.protocol === "https:",
    );
    if (!cookie) return null;
    document.cookie = cookie;
    return next;
  } catch {
    return null;
  }
}

function compactTouch(touch: AttributionTouch): AttributionTouchBody {
  const out: AttributionTouchBody = {};
  for (const [key, value] of Object.entries(touch)) {
    if (value === "" || value === 0) continue;
    Object.assign(out, { [key]: value });
  }
  return out;
}

function sameTouch(a: AttributionTouchBody, b: AttributionTouchBody): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Register-body shape: empty fields dropped. Undefined without a cookie. */
export function toAttributionPayload(
  cookie: AttributionCookie | null,
): AttributionPayloadBody | undefined {
  if (!cookie) return undefined;
  const first = compactTouch(cookie.first);
  const last = compactTouch(cookie.last);
  const payload: AttributionPayloadBody = {};
  if (Object.keys(first).length > 0) payload.first = first;
  if (Object.keys(last).length > 0) payload.last = last;
  return payload.first || payload.last ? payload : undefined;
}

function withoutFields(
  touch: AttributionTouchBody | undefined,
  fields: readonly (keyof AttributionTouchBody)[],
): AttributionTouchBody | undefined {
  if (!touch) return undefined;
  const next = { ...touch };
  for (const field of fields) delete next[field];
  return next;
}

/**
 * Compact JSON for the OAuth `attr` query parameter, at most `maxBytes` UTF-8
 * bytes. Sheds detail in order (an identical `last`, which the gateway
 * backfills from `first`; last's free text; all of last; first's free text)
 * and returns undefined when there is nothing to send or it still cannot fit.
 */
export function serializeAttributionForQuery(
  input: AttributionCookie | AttributionPayloadBody | null | undefined,
  maxBytes = ATTRIBUTION_QUERY_MAX_BYTES,
): string | undefined {
  try {
    return fitAttributionQuery(input, maxBytes);
  } catch {
    return undefined;
  }
}

function fitAttributionQuery(
  input: AttributionCookie | AttributionPayloadBody | null | undefined,
  maxBytes: number,
): string | undefined {
  if (!input) return undefined;
  const base =
    "v" in input
      ? toAttributionPayload(input)
      : toAttributionPayload(
          input.first || input.last
            ? {
                v: 1,
                first: sanitizeTouch(input.first ?? input.last),
                last: sanitizeTouch(input.last ?? input.first),
              }
            : null,
        );
  if (!base) return undefined;

  const freeText = ["utm_content", "utm_term"] as const;
  const steps: ((p: AttributionPayloadBody) => AttributionPayloadBody)[] = [
    (p) => p,
    (p) =>
      p.first && p.last && sameTouch(p.first, p.last) ? { first: p.first } : p,
    (p) => ({ first: p.first, last: withoutFields(p.last, freeText) }),
    (p) => ({ first: p.first }),
    (p) => ({ first: withoutFields(p.first, freeText) }),
    (p) => ({ first: withoutFields(p.first, ["utm_campaign"]) }),
  ];
  let payload = base;
  for (const step of steps) {
    payload = step(payload);
    if (!payload.first && !payload.last) return undefined;
    const json = JSON.stringify(payload);
    if (byteLength(json) <= maxBytes) return json;
  }
  return undefined;
}

/** The utm_source analytics reports for this browser: last, else first, else "direct". */
export function attributionUtmSource(cookie: AttributionCookie | null): string {
  return cookie?.last.utm_source || cookie?.first.utm_source || "direct";
}

export function signupAttribution(request: Request) {
  const cookies = request.headers.get("cookie") ?? "";
  // Read the original spelling, including leading zeroes.
  const raw = cookieValue(cookies, AFF_CODE_KEY);
  let aff: string | undefined;
  if (raw && raw.length <= 384) {
    try {
      const value = decodeURIComponent(raw);
      if (value.length <= 128) aff = value;
    } catch {
      /* Ignore malformed referral cookies. */
    }
  }
  const attribution = readAttributionCookie(cookies);
  return { aff_code: aff, attribution: toAttributionPayload(attribution) };
}
