import { afterEach, describe, expect, test } from "bun:test";
import {
  ANALYTICS_EVENTS,
  creditPackTier,
  PII_KEYS,
  discountLimitAnalyticsBand,
  sanitizeEventProps,
  trackEvent,
} from "@/lib/analytics";

type Call = [string, Record<string, unknown> | undefined];

/** Installs a fake browser global with a tracker; returns its recorded calls. */
function installTracker(track?: (...args: Call) => unknown): Call[] {
  const calls: Call[] = [];
  const tracker = {
    track: (name: string, data?: Record<string, unknown>) => {
      calls.push([name, data]);
      return track?.(name, data);
    },
  };
  Object.assign(globalThis, { window: { umami: tracker } });
  return calls;
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, "window");
});

describe("trackEvent is a silent no-op without a tracker", () => {
  test("no window (SSR, unit tests)", () => {
    expect(typeof window).toBe("undefined");
    expect(() =>
      trackEvent("cta_register_click", { location: "hero" }),
    ).not.toThrow();
  });

  test("window without the tracker (env unset, blocked script)", () => {
    Object.assign(globalThis, { window: {} });
    expect(() =>
      trackEvent("palette_switch", { palette: "blue" }),
    ).not.toThrow();
  });

  test("tracker present but track is not a function", () => {
    Object.assign(globalThis, { window: { umami: { track: "nope" } } });
    expect(() =>
      trackEvent("api_key_copy", { surface: "tokens" }),
    ).not.toThrow();
  });

  test("a throwing tracker never escapes", () => {
    installTracker(() => {
      throw new Error("tracker down");
    });
    expect(() =>
      trackEvent("cta_register_click", { location: "navbar" }),
    ).not.toThrow();
  });
});

describe("trackEvent delegates to the tracker", () => {
  test("forwards the event name and allowlisted props", () => {
    const calls = installTracker();
    trackEvent("cta_register_click", { location: "hero" });
    trackEvent("pricing_tier_click", { mode: "credit_pack", tier: "pack_25" });
    trackEvent("checkout_start", {
      mode: "subscription",
      tier: "pro",
      provider: "stripe",
    });
    trackEvent("signup_complete", {
      method: "password",
      provider: "password",
      utm_source: "reddit",
    });
    trackEvent("chat_first_prompt", { model: "gpt-5", tools_enabled: false });
    expect(calls).toEqual([
      ["cta_register_click", { location: "hero" }],
      ["pricing_tier_click", { mode: "credit_pack", tier: "pack_25" }],
      [
        "checkout_start",
        { mode: "subscription", tier: "pro", provider: "stripe" },
      ],
      [
        "signup_complete",
        { method: "password", provider: "password", utm_source: "reddit" },
      ],
      ["chat_first_prompt", { model: "gpt-5", tools_enabled: false }],
    ]);
  });

  test("an unknown event name is never sent", () => {
    const calls = installTracker();
    Reflect.apply(trackEvent, undefined, ["made_up_event", { a: 1 }]);
    expect(calls).toEqual([]);
  });
});

describe("PII is never forwarded", () => {
  test("PII keys smuggled into props are stripped", () => {
    const calls = installTracker();
    const props = {
      location: "footer",
      email: "a@b.c",
      username: "alice",
      api_key: "sk-123",
      apiKey: "sk-456",
      prompt: "my secret prompt",
      token: "t",
      ip: "1.2.3.4",
      password: "pw",
      secret: "s",
      authorization: "Bearer x",
      cookie: "c=1",
    };
    Reflect.apply(trackEvent, undefined, ["cta_register_click", props]);
    expect(calls).toEqual([["cta_register_click", { location: "footer" }]]);
  });

  test("the PII key list covers the spec and brief", () => {
    for (const key of [
      "email",
      "username",
      "api_key",
      "prompt",
      "token",
      "ip",
      "password",
      "secret",
      "authorization",
      "cookie",
    ])
      expect(PII_KEYS).toContain(key);
    expect(PII_KEYS).toContain("apikey");
  });

  test("no event in the dictionary declares a PII key", () => {
    for (const schema of Object.values(ANALYTICS_EVENTS))
      for (const key of Object.keys(schema.properties))
        expect(PII_KEYS).not.toContain(key.toLowerCase().replace(/_/g, ""));
  });

  test("PII-shaped values are dropped from free-text fields", () => {
    for (const value of [
      "someone@example.com",
      "sk-abcdef123",
      "Bearer abc.def",
      "eyJhbGciOiJIUzI1NiJ9.payload.sig",
    ])
      expect(
        sanitizeEventProps("chat_first_prompt", {
          model: value,
          tools_enabled: true,
        }),
      ).toEqual({ tools_enabled: true });
  });
});

describe("per-event allowlist", () => {
  test("undeclared keys are dropped", () => {
    expect(
      sanitizeEventProps("api_key_copy", {
        surface: "tokens",
        key_prefix: "sk-",
        extra: 1,
      }),
    ).toEqual({ surface: "tokens" });
  });

  test("values outside the dictionary are dropped", () => {
    expect(
      sanitizeEventProps("cta_register_click", { location: "sidebar" }),
    ).toEqual({});
    expect(sanitizeEventProps("palette_switch", { palette: "green" })).toEqual(
      {},
    );
    expect(
      sanitizeEventProps("pricing_tier_click", {
        mode: "gift",
        tier: "pack_50",
      }),
    ).toEqual({});
    expect(
      sanitizeEventProps("price_band_preset_select", { band: "temp" }),
    ).toEqual({});
    expect(
      sanitizeEventProps("signup_complete", {
        method: "sso",
        provider: "github",
        utm_source: "direct",
      }),
    ).toEqual({ provider: "github", utm_source: "direct" });
  });

  test("wrong types and non-primitive values are dropped", () => {
    expect(
      sanitizeEventProps("chat_first_prompt", {
        model: 5,
        tools_enabled: "yes",
      }),
    ).toEqual({});
    expect(
      sanitizeEventProps("checkout_start", {
        mode: "subscription",
        tier: { a: 1 },
        provider: ["stripe"],
      }),
    ).toEqual({ mode: "subscription" });
  });

  test("free-text values are length-capped and must be non-empty", () => {
    expect(
      sanitizeEventProps("checkout_start", {
        mode: "credit_pack",
        tier: "x".repeat(65),
        provider: "",
      }),
    ).toEqual({ mode: "credit_pack" });
  });

  test("unknown event names and non-object props are handled", () => {
    expect(sanitizeEventProps("nope", { a: 1 })).toBeNull();
    expect(sanitizeEventProps("toString", {})).toBeNull();
    expect(sanitizeEventProps("api_key_copy", null)).toEqual({});
    expect(sanitizeEventProps("api_key_copy", "surface")).toEqual({});
  });

  test("the dictionary is exactly the eight v1 events, the enterprise funnel and the comparison pages", () => {
    const shape = Object.fromEntries(
      Object.entries(ANALYTICS_EVENTS).map(([name, schema]) => [
        name,
        Object.keys(schema.properties).sort(),
      ]),
    );
    expect(shape).toEqual({
      comparison_view: ["locale", "page_slug"],
      price_compare_change: ["component", "locale", "model_id", "page_slug"],
      migration_copy: ["component", "locale", "page_slug"],
      integration_click: ["component", "locale", "page_slug", "target_route"],
      cta_register_click: ["location"],
      price_band_preset_select: ["band"],
      pricing_tier_click: ["mode", "tier"],
      checkout_start: ["mode", "provider", "tier"],
      email_link_requested: [],
      email_link_login_link: [],
      email_link_login_code: [],
      chat_login_open: [],
      chat_login_verified: [],
      chat_login_sent: [],
      email_link_wrong_browser: [],
      signup_complete: ["method", "provider", "utm_source"],
      oauth_complete: [],
      key_created: [],
      payment_success: [],
      first_request_success: [],
      api_key_copy: ["surface"],
      chat_first_prompt: ["model", "tools_enabled"],
      palette_switch: ["palette"],
      enterprise_view: ["locale", "source"],
      enterprise_cta_click: ["cta", "locale", "source"],
      enterprise_form_start: ["cta", "locale", "source"],
      enterprise_form_submit: ["cta", "locale", "source"],
      enterprise_form_result: [
        "cta",
        "error_category",
        "locale",
        "result",
        "source",
      ],
    });
  });

  test("every allowed enum value passes", () => {
    for (const location of ["hero", "navbar", "pricing", "models", "footer"])
      expect(sanitizeEventProps("cta_register_click", { location })).toEqual({
        location,
      });
    for (const band of [
      "value",
      "balanced",
      "standard",
      "flagship",
      "official",
    ])
      expect(sanitizeEventProps("price_band_preset_select", { band })).toEqual({
        band,
      });
    for (const tier of [
      "starter",
      "pro",
      "team",
      "pack_10",
      "pack_25",
      "pack_100",
      "pack_500",
    ])
      expect(
        sanitizeEventProps("pricing_tier_click", {
          mode: "subscription",
          tier,
        }),
      ).toEqual({ mode: "subscription", tier });
    for (const surface of ["dashboard", "tokens", "onboarding"])
      expect(sanitizeEventProps("api_key_copy", { surface })).toEqual({
        surface,
      });
    for (const palette of ["mono", "blue", "phosphor"])
      expect(sanitizeEventProps("palette_switch", { palette })).toEqual({
        palette,
      });
  });
});

describe("mappings into the dictionary", () => {
  test("every discount limit maps to an allowed band", () => {
    expect(discountLimitAnalyticsBand({})).toBe("flagship");
    expect(discountLimitAnalyticsBand({ max: 0.15 })).toBe("value");
    expect(discountLimitAnalyticsBand({ max: 0.2 })).toBe("value");
    expect(discountLimitAnalyticsBand({ max: 0.5 })).toBe("balanced");
    expect(discountLimitAnalyticsBand({ min: 0.2, max: 0.85 })).toBe(
      "standard",
    );
    expect(discountLimitAnalyticsBand({ max: 1 })).toBe("official");
    // A legacy floor-only key (old "default" preset) reads off its floor.
    expect(discountLimitAnalyticsBand({ min: 0.9 })).toBe("standard");
    for (const max of [0.1, 0.4, 0.65, 0.9, 1, 2])
      expect(
        sanitizeEventProps("price_band_preset_select", {
          band: discountLimitAnalyticsBand({ max }),
        }),
      ).toEqual({ band: discountLimitAnalyticsBand({ max }) });
  });

  test("credit pack amounts map to pack tiers, others to null", () => {
    expect(creditPackTier(10)).toBe("pack_10");
    expect(creditPackTier(25)).toBe("pack_25");
    expect(creditPackTier(100)).toBe("pack_100");
    expect(creditPackTier(500)).toBe("pack_500");
    expect(creditPackTier(5)).toBeNull();
    expect(creditPackTier(50)).toBeNull();
    expect(creditPackTier(10.5)).toBeNull();
  });
});
