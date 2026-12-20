import { t, type Static, type TSchema } from "elysia";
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
  track: (
    event: string,
    data?: Record<string, string | number | boolean>,
  ) => unknown;
};

declare global {
  interface Window {
    umami?: UmamiTracker;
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

/** Event dictionary v1 (spec §3.3). Each property is a strict allowlist. */
export const ANALYTICS_EVENTS = {
  cta_register_click: t.Object({ location: ctaLocation }),
  /** A key's discount-rate limit was committed. Name kept from the retired
   *  preset buttons so the dashboards stay stable. */
  price_band_preset_select: t.Object({ band: priceBandAnalytics }),
  pricing_tier_click: t.Object({ mode: checkoutMode, tier: pricingTier }),
  checkout_start: t.Object({
    mode: checkoutMode,
    tier: freeText,
    provider: freeText,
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
  payment_success: t.Object({}),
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

/** Fire one funnel event. Safe in SSR, tests and with the tracker blocked. */
export function trackEvent<N extends AnalyticsEventName>(
  name: N,
  props: AnalyticsEventProps<N>,
): void {
  try {
    if (typeof window === "undefined") return;
    const tracker = window.umami;
    if (!tracker || typeof tracker.track !== "function") return;
    const data = sanitizeEventProps(name, props);
    if (!data) return;
    tracker.track(name, data);
  } catch {
    // Analytics must never break the flow that fired it.
  }
}
