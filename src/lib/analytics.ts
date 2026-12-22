import { t, type Static, type TSchema } from "elysia";
import { errorAction } from "@/lib/api/actionable-error";
import { Value } from "@sinclair/typebox/value";
import type { RatioBand } from "@/lib/api/discount-rate";
import {
  enterpriseContactResult,
  enterpriseCta,
} from "@/lib/enterprise/contact-payload";

/**
 * The ONLY door to the traffic tracker (self-hosted Umami, spec Layer 2).
 * Business code calls `trackEvent`; nothing else reads the tracker global.
 *
 * - No tracker (env unset, blocked, SSR, tests): silent no-op.
 * - Only the keys an event declares are forwarded, each checked against its
 *   schema. PII-shaped keys and values are dropped before anything else.
 * - A throwing tracker is swallowed: analytics never breaks a user flow.
 *
 * Commercial attribution (signups, revenue) is NOT here. That is the
 * wanmo_attr cookie and the gateway's user_attributions (src/lib/attribution.ts).
 */

type UmamiTracker = {
  identify?: (data: { user_id: number }) => Promise<void>;
  track: (
    event: string,
    data?: Record<string, string | number | boolean>,
  ) => unknown;
};

declare global {
  interface Window {
    umami?: UmamiTracker;
    wanmoBeforeSend?: typeof import("./analytics-url").beforeSend;
  }
}

const freeText = t.String({ minLength: 1, maxLength: 64 });

export const ctaLocation = t.Union([
  t.Literal("hero"),
  t.Literal("navbar"),
  t.Literal("pricing"),
  t.Literal("models"),
  t.Literal("footer"),
]);
export type CtaLocation = Static<typeof ctaLocation>;

export const priceBandAnalytics = t.Union([
  t.Literal("value"),
  t.Literal("balanced"),
  t.Literal("standard"),
  t.Literal("flagship"),
  t.Literal("official"),
]);
export type PriceBandAnalytics = Static<typeof priceBandAnalytics>;

/**
 * Per-key discount limit -> dictionary band, so the Umami dictionary and its
 * dashboards stay stable after the five presets became one slider. Read off
 * the cap (the most the key may pay): <=0.2x value, <=0.6x balanced, <=0.9x
 * standard, above that official. No limit is automatic routing, reported as
 * flagship like the old `auto` preset.
 */
export function discountLimitAnalyticsBand(
  band: RatioBand,
): PriceBandAnalytics {
  const cap = band.max ?? band.min;
  if (cap === undefined) return "flagship";
  if (cap <= 0.2) return "value";
  if (cap <= 0.6) return "balanced";
  if (cap <= 0.9) return "standard";
  return "official";
}

export const checkoutMode = t.Union([
  t.Literal("subscription"),
  t.Literal("credit_pack"),
]);
export type CheckoutMode = Static<typeof checkoutMode>;

export const pricingTier = t.Union([
  t.Literal("starter"),
  t.Literal("pro"),
  t.Literal("team"),
  t.Literal("pack_10"),
  t.Literal("pack_25"),
  t.Literal("pack_100"),
  t.Literal("pack_500"),
]);
export type PricingTier = Static<typeof pricingTier>;

const CREDIT_PACK_TIERS: Readonly<Record<number, PricingTier>> = {
  10: "pack_10",
  25: "pack_25",
  100: "pack_100",
  500: "pack_500",
};

/** The dictionary tier of a credit pack amount (USD), or null for any other amount. */
export function creditPackTier(amount: number): PricingTier | null {
  return CREDIT_PACK_TIERS[amount] ?? null;
}

export const signupMethod = t.Union([
  t.Literal("password"),
  t.Literal("oauth"),
]);

export const apiKeySurface = t.Union([
  t.Literal("dashboard"),
  t.Literal("tokens"),
  t.Literal("onboarding"),
]);
export type ApiKeySurface = Static<typeof apiKeySurface>;

export const analyticsPalette = t.Union([
  t.Literal("mono"),
  t.Literal("blue"),
  t.Literal("phosphor"),
]);
export type AnalyticsPalette = Static<typeof analyticsPalette>;

// Enterprise page funnel (enterprise PRD §9.2). Five properties, every one an
// enum: no free text, so nothing a visitor types can ride along.
// A locale tag by shape ("en", "zh-CN"), so this module stays free of the
// app's config imports: two to five characters cannot carry anything typed.
const enterpriseAnalyticsLocale = t.String({
  pattern: "^[a-z]{2}(-[A-Z]{2})?$",
});
const enterpriseAnalyticsSource = t.Literal("enterprise");
const enterpriseErrorCategory = t.Union([
  t.Literal("validation"),
  t.Literal("verification"),
  t.Literal("rate_limit"),
  t.Literal("unavailable"),
]);
export type EnterpriseErrorCategory = Static<typeof enterpriseErrorCategory>;
const enterpriseFunnelStep = {
  locale: enterpriseAnalyticsLocale,
  cta: enterpriseCta,
  source: enterpriseAnalyticsSource,
};

// Alternative / comparison pages (alternative SEO spec §9.3). Five public,
// non-personal properties: which page, which language, which component, a
// public catalog model id and the internal route a link leads to. Literals
// are repeated here so this module stays free of the app's config imports.
const comparisonPageSlug = t.Union([
  t.Literal("openrouter-alternative"),
  t.Literal("fal-ai-alternative"),
  t.Literal("replicate-alternative"),
]);
export const comparisonComponent = t.Union([
  t.Literal("hero"),
  t.Literal("migration_diff"),
  t.Literal("reasons"),
  t.Literal("architecture"),
  t.Literal("pricing"),
  t.Literal("strengths"),
  t.Literal("teams"),
  t.Literal("migration_steps"),
  t.Literal("footer_cta"),
]);
export type ComparisonComponent = Static<typeof comparisonComponent>;
const comparisonTargetRoute = t.Union([
  t.Literal("/models"),
  t.Literal("/pricing"),
  t.Literal("/docs/integrations"),
  t.Literal("/enterprise"),
  t.Literal("/ai-image"),
  t.Literal("/ai-video"),
]);
// A public catalog id ("claude-sonnet-4-6", "vendor/model:free"): no spaces,
// no "@", so nothing typed by a visitor fits.
const comparisonModelId = t.String({
  pattern: "^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$",
});
const comparisonPage = {
  page_slug: comparisonPageSlug,
  locale: enterpriseAnalyticsLocale,
};

function choices<T extends string>(...values: T[]) {
  return t.Union(values.map((value) => t.Literal(value)));
}

const method = choices(
  "card",
  "alipay",
  "wechat",
  "crypto",
  "paypal",
  "digistore",
);
const category = choices(
  "ip_limit",
  "registration_closed",
  "email_verification",
  "turnstile",
  "invalid_key",
  "unauthorized",
  "token_quota",
  "insufficient_balance",
  "rate_limit",
  "upstream_unavailable",
  "unexpected_response",
  "other",
);
export const quoteMethods = {
  stripe: "card",
  nowpayments: "crypto",
  lantu: "wechat",
  epay: "alipay",
} as const;
const paywall = t.Object({
  surface: choices(
    "empty_balance",
    "low_balance",
    "trial",
    "agent_nudge",
    "waitlist",
  ),
});
const dollars = t.Number({ exclusiveMinimum: 0 });

export function errorCategory(error: Parameters<typeof errorAction>[0]) {
  return (
    errorAction({ ...error, message: error.message ?? "" })?.category ??
    (/unexpected_response/i.test(error.code || error.message)
      ? "unexpected_response"
      : "other")
  );
}

/** Only dictionary properties can be sent. */
export const ANALYTICS_EVENTS = {
  cta_register_click: t.Object({ location: ctaLocation }),
  /** A key's discount-rate limit was committed. Name kept from the retired
   *  preset buttons so the dashboards stay stable. */
  price_band_preset_select: t.Object({ band: priceBandAnalytics }),
  pricing_tier_click: t.Object({ mode: checkoutMode, tier: pricingTier }),
  paywall_view: paywall,
  paywall_click: paywall,
  request_error_shown: t.Object({
    surface: choices("chat", "studio", "api_test"),
    category,
  }),
  topup_amount_select: t.Object({
    amount: t.Integer({ minimum: 1 }),
    kind: choices("preset", "custom"),
    method,
  }),
  payment_method_select: t.Object({
    method,
    state: choices("ready", "unconfigured", "locale_notice"),
  }),
  invoice_toggle: t.Object({ enabled: t.Boolean(), method }),
  checkout_quote: t.Object({
    result: choices("shown", "error", "refresh", "confirm", "dismiss"),
    method,
  }),
  checkout_start: t.Object({
    mode: checkoutMode,
    tier: t.Union([pricingTier, t.Literal("custom"), t.Literal("other")]),
    provider: choices(
      "stripe",
      "creem",
      "nowpayments",
      "epay",
      "lantu",
      "freemius",
      "digistore",
    ),
    method: t.Optional(method),
    amount: t.Optional(dollars),
    invoice: t.Optional(t.Boolean()),
    surface: t.Optional(choices("pricing", "billing", "guest")),
  }),
  checkout_error: t.Object({
    mode: checkoutMode,
    method,
    stage: choices("quote", "create"),
    category,
  }),
  checkout_return: t.Object({
    mode: checkoutMode,
    surface: choices("billing", "guest", "qr"),
    result: choices(
      "paid",
      "cancelled",
      "failed",
      "expired",
      "timeout",
      "pending",
      "login_required",
    ),
    method: t.Optional(method),
  }),
  signup_start: t.Object({
    method: choices("password", "email_link", "oauth"),
  }),
  auth_error: t.Object({
    flow: choices("register", "login", "email_link", "oauth", "twofa"),
    category,
  }),
  email_link_requested: t.Object({}),
  email_link_login_link: t.Object({}),
  email_link_login_code: t.Object({}),
  chat_login_open: t.Object({}),
  chat_login_verified: t.Object({}),
  chat_login_sent: t.Object({}),
  email_link_wrong_browser: t.Object({}),
  signup_complete: t.Object({
    method: signupMethod,
    provider: freeText,
    utm_source: freeText,
  }),
  oauth_complete: t.Object({}),
  key_created: t.Object({}),
  payment_success: t.Object({
    mode: checkoutMode,
    method: t.Optional(method),
    amount: t.Optional(dollars),
    revenue: t.Optional(dollars),
    currency: t.Optional(t.Literal("USD")),
  }),
  first_request_success: t.Object({}),
  api_key_copy: t.Object({ surface: apiKeySurface }),
  chat_first_prompt: t.Object({
    model: t.String({ minLength: 1, maxLength: 128 }),
    tools_enabled: t.Boolean(),
  }),
  /** Retired with the palette switcher (light = blue, dark = phosphor is
   *  fixed now). Kept so the Umami dictionary and dashboards stay stable. */
  palette_switch: t.Object({ palette: analyticsPalette }),
  enterprise_view: t.Object({
    locale: enterpriseAnalyticsLocale,
    source: enterpriseAnalyticsSource,
  }),
  enterprise_cta_click: t.Object(enterpriseFunnelStep),
  enterprise_form_start: t.Object(enterpriseFunnelStep),
  enterprise_form_submit: t.Object(enterpriseFunnelStep),
  /** `sent` is the only conversion: it is the server's answer, not a click. */
  enterprise_form_result: t.Object({
    ...enterpriseFunnelStep,
    result: enterpriseContactResult,
    error_category: t.Optional(enterpriseErrorCategory),
  }),
  comparison_view: t.Object(comparisonPage),
  price_compare_change: t.Object({
    ...comparisonPage,
    component: comparisonComponent,
    model_id: t.Optional(comparisonModelId),
  }),
  migration_copy: t.Object({
    ...comparisonPage,
    component: comparisonComponent,
  }),
  integration_click: t.Object({
    ...comparisonPage,
    component: comparisonComponent,
    target_route: comparisonTargetRoute,
  }),
} as const;

type AnalyticsEvents = typeof ANALYTICS_EVENTS;
export type AnalyticsEventName = keyof AnalyticsEvents;
export type AnalyticsEventProps<N extends AnalyticsEventName> = Static<
  AnalyticsEvents[N]
>;

const EVENT_PROPERTIES: Record<
  string,
  Record<string, TSchema>
> = Object.fromEntries(
  Object.entries(ANALYTICS_EVENTS).map(([name, schema]) => [
    name,
    schema.properties,
  ]),
);

/** Keys that must never reach the tracker, whatever an event declares. */
export const PII_KEYS: readonly string[] = [
  "email",
  "username",
  "api_key",
  "apikey",
  "prompt",
  "token",
  "ip",
  "password",
  "secret",
  "authorization",
  "cookie",
];

function isPiiKey(key: string): boolean {
  const normalized = key.toLowerCase().replace(/[^a-z]/g, "");
  return PII_KEYS.some((pii) => normalized === pii.replace(/[^a-z]/g, ""));
}

// Values that look like an email address or a secret key, whatever their key.
const PII_VALUE = /@|\bsk-[a-z\d]|^bearer\s|^eyj[a-z\d_-]{10,}\./i;

/**
 * The props that may be sent for `name`: declared keys only, PII dropped,
 * each value valid for its schema. Exported for tests.
 */
export function sanitizeEventProps(
  name: string,
  props: unknown,
): Record<string, string | number | boolean> | null {
  if (!Object.hasOwn(EVENT_PROPERTIES, name)) return null;
  const properties = EVENT_PROPERTIES[name];
  const input: Record<string, unknown> =
    props && typeof props === "object" ? { ...props } : {};
  const out: Record<string, string | number | boolean> = {};
  for (const [key, valueSchema] of Object.entries(properties)) {
    if (isPiiKey(key) || !Object.hasOwn(input, key)) continue;
    const value = input[key];
    if (
      typeof value !== "string" &&
      typeof value !== "number" &&
      typeof value !== "boolean"
    )
      continue;
    if (typeof value === "string" && PII_VALUE.test(value)) continue;
    if (!Value.Check(valueSchema, value)) continue;
    out[key] = value;
  }
  return out;
}

// Only Stripe can omit the currency on a known dollar checkout.
export function usdRevenue(
  value: number,
  row: { payment_method: string; payment_currency?: unknown },
  stripeUsd = row.payment_method === "stripe",
) {
  const currency = row.payment_currency;
  const usd =
    currency === undefined
      ? stripeUsd
      : typeof currency === "string" && currency.toUpperCase() === "USD";
  return usd && Number.isFinite(value) && value > 0
    ? { revenue: value, currency: "USD" as const }
    : {};
}

const impressions = new Set<string>();
let userId: number | undefined;
let identified: number | undefined;
const waiting: Array<() => void> = [];

export function identify(id?: number) {
  userId = id && Number.isSafeInteger(id) && id > 0 ? id : undefined;
  if (!userId) {
    identified = undefined;
    return;
  }
  try {
    if (
      typeof window === "undefined" ||
      !window.umami?.identify ||
      identified === userId
    )
      return;
    // A distinct id would split the session at login.
    void Promise.resolve(window.umami.identify({ user_id: userId })).catch(
      () => {},
    );
    identified = userId;
  } catch {
    // A blocked tracker must not interrupt login.
  }
}

export function trackerReady() {
  identify(userId);
  for (const send of waiting.splice(0)) send();
}

/** Fire one funnel event. Safe in SSR, tests and with the tracker blocked. */
export function trackEvent<N extends AnalyticsEventName>(
  name: N,
  props: AnalyticsEventProps<N>,
): void {
  try {
    if (typeof window === "undefined") return;
    const data = sanitizeEventProps(name, props);
    if (!data || (name === "topup_amount_select" && !data.amount)) return;
    if (!window.umami?.track) {
      // Only queue sanitized values while a configured script loads.
      if (window.wanmoBeforeSend && waiting.length < 32)
        waiting.push(() => trackEvent(name, data as AnalyticsEventProps<N>));
      return;
    }
    if (name.endsWith("_view") || name.endsWith("_shown")) {
      const key = [
        window.location?.pathname,
        name,
        data.surface ?? data.method ?? data.page_slug,
      ].join(":");
      if (impressions.has(key)) return;
      impressions.add(key);
    }
    void Promise.resolve(window.umami.track(name, data)).catch(() => {});
  } catch {
    // Analytics must never break the flow that fired it.
  }
}

/** Observe the notice itself, including notices below the fold. */
export function onVisible<N extends "paywall_view" | "request_error_shown">(
  name: N,
  props: AnalyticsEventProps<N>,
) {
  return (node: Element | null) => {
    if (!node || (!window.umami && !window.wanmoBeforeSend)) return;
    if (typeof IntersectionObserver === "undefined")
      return trackEvent(name, props);
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        trackEvent(name, props);
      }
    });
    observer.observe(node);
    return () => observer.disconnect();
  };
}

export function balanceSurface(state?: string) {
  if (state === "EMPTY") return "empty_balance";
  if (state === "LOW") return "low_balance";
  if (state === "TRIAL") return "trial";
}
