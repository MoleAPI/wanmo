import { beforeSend } from "./analytics-url";
import {
  rememberSubscription,
  watchSubscription,
} from "./subscription-analytics";
import type { SubscriptionOrder } from "@/openapi";
import { afterEach, describe, expect, test } from "bun:test";
import {
  ANALYTICS_EVENTS,
  creditPackTier,
  identify,
  trackerReady,
  usdRevenue,
  errorCategory,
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

  test("event properties stay aligned with the tracking dictionary", () => {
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
      paywall_view: ["surface"],
      paywall_click: ["surface"],
      request_error_shown: ["category", "surface"],
      topup_amount_select: ["amount", "kind", "method"],
      payment_method_select: ["method", "state"],
      invoice_toggle: ["enabled", "method"],
      checkout_quote: ["method", "result"],
      checkout_start: [
        "amount",
        "invoice",
        "method",
        "mode",
        "provider",
        "surface",
        "tier",
      ],
      checkout_error: ["category", "method", "mode", "stage"],
      checkout_return: ["method", "mode", "result", "surface"],
      signup_start: ["method"],
      auth_error: ["category", "flow"],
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
      payment_success: ["amount", "currency", "method", "mode", "revenue"],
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

describe("checkout and signup analytics", () => {
  test("only declared enums, amounts and flags survive", () => {
    const examples = {
      paywall_view: { surface: "trial" },
      paywall_click: { surface: "empty_balance" },
      request_error_shown: { surface: "studio", category: "token_quota" },
      topup_amount_select: { amount: 20, kind: "preset", method: "crypto" },
      payment_method_select: { method: "wechat", state: "locale_notice" },
      invoice_toggle: { enabled: false, method: "alipay" },
      checkout_quote: { result: "refresh", method: "card" },
      checkout_start: {
        mode: "credit_pack",
        provider: "stripe",
        tier: "custom",
        method: "card",
        amount: 5.5,
        surface: "guest",
        invoice: true,
      },
      checkout_error: {
        mode: "subscription",
        method: "paypal",
        stage: "create",
        category: "other",
      },
      checkout_return: {
        mode: "credit_pack",
        surface: "qr",
        result: "expired",
      },
      payment_success: {
        mode: "subscription",
        method: "card",
        amount: 8,
        revenue: 7.25,
        currency: "USD",
      },
      signup_start: { method: "email_link" },
      auth_error: { flow: "twofa", category: "unauthorized" },
    };
    for (const [name, props] of Object.entries(examples)) {
      expect(
        sanitizeEventProps(name, {
          ...props,
          trade_no: "private",
          message: "private",
          email: "private",
        }),
      ).toEqual(props);
      expect(
        sanitizeEventProps(
          name,
          Object.fromEntries(
            Object.keys(props).map((key) => [key, "not allowed"]),
          ),
        ),
      ).toEqual({});
    }
    expect(sanitizeEventProps("topup_amount_select", { amount: 1.5 })).toEqual(
      {},
    );
    expect(
      sanitizeEventProps("payment_success", {
        currency: "EUR",
        revenue: Infinity,
        amount: -1,
      }),
    ).toEqual({});
    expect(errorCategory({ message: "", status: 503 })).toBe(
      "upstream_unavailable",
    );
    expect(errorCategory({ message: "ERRORS.UNEXPECTED_RESPONSE" })).toBe(
      "unexpected_response",
    );
  });
  test("impressions are unique per surface, clicks repeat", () => {
    const calls = installTracker();
    for (let i = 0; i < 2; i++) {
      trackEvent("paywall_view", { surface: "trial" });
      trackEvent("request_error_shown", { surface: "chat", category: "other" });
      trackEvent("paywall_click", { surface: "trial" });
    }
    trackEvent("paywall_view", { surface: "low_balance" });
    expect(calls.map(([event]) => event)).toEqual([
      "paywall_view",
      "request_error_shown",
      "paywall_click",
      "paywall_click",
      "paywall_view",
    ]);
  });
  test("a late tracker adds user_id once without changing the distinct id", () => {
    const properties: { user_id: number }[] = [];
    Object.assign(globalThis, { window: { wanmoBeforeSend: beforeSend } });
    identify(42);
    trackEvent("signup_start", { method: "password" });
    const calls = installTracker();
    window.umami!.identify = async (data) => {
      properties.push(data);
    };
    trackerReady();
    identify(42);
    identify(0);
    identify(NaN);
    identify(2.5);
    identify(43);
    expect(properties).toStrictEqual([{ user_id: 42 }, { user_id: 43 }]);
    expect(calls).toEqual([["signup_start", { method: "password" }]]);
    identify();
  });
  test("filter both URL fields before sending pageviews, events and identity", () => {
    const utm = "/?utm_source=search&utm_medium=cpc&utm_extra=x";
    expect(
      beforeSend("identify", {
        url: utm,
        referrer: "/auth/email-link#l=private",
      }),
    ).toEqual({ url: utm, referrer: "/auth/email-link" });
    expect(
      beforeSend("event", {
        url: "/billing?token=secret&checkout=x&topup=success&subscription=cancel#details",
        referrer:
          "https://example.org/?guest=ref&utm_source=search&subscription=success&email=x#frag",
        name: "x",
      }),
    ).toEqual({
      url: "/billing",
      referrer: "https://example.org/?utm_source=search",
      name: "x",
    });
    for (const key of [
      "gclid",
      "fbclid",
      "rdt_cid",
      "ttclid",
      "msclkid",
      "twclid",
      "li_fat_id",
    ]) {
      expect(
        beforeSend("event", {
          url: "/?aff=x&" + key + "=ad&cancel_guest=x#hash",
        }).url,
      ).toBe("/?" + key + "=ad");
    }
    expect(beforeSend("event", { url: "/pricing#?utm_source=no" }).url).toBe(
      "/pricing",
    );
  });
  test("attribution survives on browsers without URLSearchParams.size", () => {
    const proto = URLSearchParams.prototype;
    const size = Object.getOwnPropertyDescriptor(proto, "size");
    try {
      Reflect.deleteProperty(proto, "size");
      expect(new URLSearchParams("a=b").size).toBeUndefined();
      expect(
        beforeSend("event", {
          url: "/?utm_source=ad&token=private&gclid=click#hidden",
          referrer: "/billing?checkout=private",
        }),
      ).toEqual({ url: "/?utm_source=ad&gclid=click", referrer: "/billing" });
    } finally {
      if (size) Object.defineProperty(proto, "size", size);
    }
  });
  test("confirmed payments count without attributing unknown or foreign revenue to USD", () => {
    const calls = installTracker();
    trackEvent("payment_success", { mode: "credit_pack", method: "wechat" });
    expect(calls).toEqual([
      ["payment_success", { mode: "credit_pack", method: "wechat" }],
    ]);
    const other = { payment_method: "alipay", payment_provider: "stripe" };
    const stripe = { payment_method: "stripe" };
    const usd = { revenue: 12, currency: "USD" };
    expect(usdRevenue(12, other)).toEqual({});
    expect(usdRevenue(12, { ...stripe, payment_currency: "CNY" })).toEqual({});
    expect(usdRevenue(12, { ...stripe, payment_currency: null })).toEqual({});
    expect(usdRevenue(0, stripe)).toEqual({});
    expect(usdRevenue(12, { ...other, payment_currency: "uSd" })).toEqual(usd);
    expect(usdRevenue(12, stripe)).toEqual(usd);
  });

  test("only a matched, paid subscription is counted and the reference stays local", async () => {
    const calls = installTracker();
    window.wanmoBeforeSend = beforeSend;
    let value: string | null = null;
    Object.assign(globalThis, {
      sessionStorage: {
        getItem: () => value,
        setItem: (_: string, v: string) => {
          value = v;
        },
        removeItem: () => {
          value = null;
        },
      },
    });
    const paid = {
      trade_no: "reference",
      money: 9,
      status: "success",
    } as SubscriptionOrder;
    let queries = 0;
    const query = async () => {
      queries++;
      return [paid];
    };
    try {
      // A legacy checkout without an order reference clears any earlier attempt.
      rememberSubscription({ trade_no: "older", tier: "pro", amount: 9 });
      rememberSubscription(undefined);
      expect(watchSubscription("success", query)).toBeUndefined();
      expect(watchSubscription("cancel", query)).toBeUndefined();
      expect(queries).toBe(0);
      expect(calls).toEqual([]);
      rememberSubscription({ trade_no: "reference", tier: "pro", amount: 9 });
      const stop = watchSubscription("success", async () => [
        { ...paid, trade_no: "different" },
        { ...paid, status: "pending" },
      ]);
      await Bun.sleep(1);
      stop?.();
      expect(calls).toEqual([]);
      watchSubscription("success", query);
      await Bun.sleep(1);
      expect(watchSubscription("success", query)).toBeUndefined();
      expect(calls).toEqual([
        [
          "checkout_return",
          {
            mode: "subscription",
            surface: "billing",
            result: "paid",
            method: "card",
          },
        ],
        [
          "payment_success",
          {
            mode: "subscription",
            method: "card",
            amount: 9,
            revenue: 9,
            currency: "USD",
          },
        ],
      ]);
      rememberSubscription({ trade_no: "second", tier: "pro", amount: 9 });
      watchSubscription("cancel", query);
      expect(calls.slice(2)).toEqual([
        [
          "checkout_return",
          {
            mode: "subscription",
            surface: "billing",
            result: "cancelled",
            method: "card",
          },
        ],
      ]);
      expect(queries).toBe(1);
      expect(value).toBeNull();
      // A non-dollar plan and a zero settlement are separate success cases.
      for (const [amount, money] of [
        [undefined, 9],
        [9, 0],
      ] as const) {
        calls.length = 0;
        rememberSubscription({ trade_no: "reference", tier: "pro", amount });
        watchSubscription("success", async () => [
          { ...paid, payment_method: "stripe", money },
        ]);
        await Bun.sleep(1);
        expect(calls).toHaveLength(2);
        expect(calls[1]).toEqual([
          "payment_success",
          { mode: "subscription", method: "card", ...(amount && { amount }) },
        ]);
      }
    } finally {
      Reflect.deleteProperty(globalThis, "sessionStorage");
    }
  });
});
