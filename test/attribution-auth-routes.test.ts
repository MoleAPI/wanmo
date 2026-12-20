import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  serializeAttributionForQuery,
  type AttributionCookie,
} from "@/lib/attribution";

// The BFF forwards attribution untouched; the gateway sanitizes and stores it
// (or ignores it). Nothing here may make a signup or OAuth start fail.

type Upstream = { path: string; search: URLSearchParams; body: unknown };
const calls: Upstream[] = [];
const fetchBefore = globalThis.fetch;

beforeAll(() => {
  process.env.SESSION_SECRET ||= "attribution-fixture-".repeat(3);
  globalThis.fetch = Object.assign(
    async (input: Parameters<typeof fetch>[0], options?: RequestInit) => {
      const url = new URL(String(input));
      calls.push({
        path: url.pathname,
        search: url.searchParams,
        body: options?.body ? JSON.parse(String(options.body)) : null,
      });
      if (url.pathname === "/api/oauth/state")
        return Response.json({ success: true, message: "", data: "state-1" });
      return Response.json({ success: true, message: "", data: null });
    },
    fetchBefore,
  );
});

afterAll(() => {
  globalThis.fetch = fetchBefore;
});

async function route() {
  const { authRoute } = await import("@/server/auth/account/route");
  return authRoute;
}

function register(body: object) {
  return route().then((r) =>
    r.handle(
      new Request("http://localhost/account/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
    ),
  );
}

function oauthState(query: Record<string, string>) {
  return route().then((r) =>
    r.handle(
      new Request(
        `http://localhost/account/oauth/state?${new URLSearchParams(query)}`,
      ),
    ),
  );
}

const baseRegister = {
  username: "tester",
  password: "password123",
  customer_type: "consumer",
};

const attribution = {
  first: {
    utm_source: "reddit",
    utm_medium: "paid_social",
    utm_campaign: "2026q4_claude_price_band",
    click_id_type: "rdt_cid",
    click_id: "41234567890",
    landing_path: "/en/pricing",
    referrer_host: "www.reddit.com",
    seen_at: 1795847000,
  },
  last: {
    utm_source: "llms_txt",
    utm_medium: "ai_discovery",
    landing_path: "/en/models",
    referrer_host: "chatgpt.com",
    seen_at: 1795933400,
  },
};

describe("POST /account/register attribution passthrough", () => {
  test("forwards the attribution object verbatim to /api/user/register", async () => {
    calls.length = 0;
    const res = await register({ ...baseRegister, attribution });
    expect(res.status).toBe(200);
    const upstream = calls.find((c) => c.path === "/api/user/register");
    expect(upstream).toBeDefined();
    expect(upstream!.body).toEqual({ ...baseRegister, attribution });
  });

  test("first-only payloads pass through (the gateway backfills last)", async () => {
    calls.length = 0;
    const res = await register({
      ...baseRegister,
      attribution: { first: attribution.first },
    });
    expect(res.status).toBe(200);
    expect(calls.at(-1)!.body).toEqual({
      ...baseRegister,
      attribution: { first: attribution.first },
    });
  });

  test("omitting attribution is backward compatible: no key upstream", async () => {
    calls.length = 0;
    const res = await register(baseRegister);
    expect(res.status).toBe(200);
    const body = calls.at(-1)!.body;
    expect(body).toEqual(baseRegister);
    expect(Object.keys(body as object)).not.toContain("attribution");
  });

  test("the turnstile token still travels as a query param, not in the body", async () => {
    calls.length = 0;
    await register({ ...baseRegister, attribution, turnstile: "tt" });
    const upstream = calls.at(-1)!;
    expect(upstream.search.get("turnstile")).toBe("tt");
    expect(upstream.body).toEqual({ ...baseRegister, attribution });
  });
});

describe("GET /account/oauth/state attr passthrough", () => {
  const cookie: AttributionCookie = {
    v: 1,
    first: {
      utm_source: "reddit",
      utm_medium: "",
      utm_campaign: "",
      utm_content: "",
      utm_term: "",
      click_id_type: "gclid",
      click_id: "G1",
      landing_path: "/en/pricing",
      referrer_host: "www.reddit.com",
      seen_at: 100,
    },
    last: {
      utm_source: "bing",
      utm_medium: "",
      utm_campaign: "",
      utm_content: "",
      utm_term: "",
      click_id_type: "",
      click_id: "",
      landing_path: "/en/models",
      referrer_host: "",
      seen_at: 200,
    },
  };

  test("forwards attr verbatim to /api/oauth/state", async () => {
    calls.length = 0;
    const attr = serializeAttributionForQuery(cookie)!;
    expect(new TextEncoder().encode(attr).length).toBeLessThanOrEqual(1500);
    const res = await oauthState({
      provider: "github",
      redirect: "http://localhost/api/auth/account/oauth/callback",
      attr,
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true,
      message: "",
      data: "state-1",
    });
    const upstream = calls.find((c) => c.path === "/api/oauth/state")!;
    expect(res.headers.getSetCookie().some(
      (value) => value.startsWith("oauth_flow=") && value.includes("Secure"),
    )).toBe(true);
    expect(upstream.search.get("attr")).toBe(attr);
    expect(JSON.parse(upstream.search.get("attr")!)).toEqual(JSON.parse(attr));
    expect(upstream.search.get("provider")).toBe("github");
  });

  test("omitting attr is backward compatible: no attr param upstream", async () => {
    calls.length = 0;
    const res = await oauthState({ provider: "github", aff: "XYZ" });
    expect(res.status).toBe(200);
    const upstream = calls.find((c) => c.path === "/api/oauth/state")!;
    expect(upstream.search.has("attr")).toBe(false);
    expect(upstream.search.get("aff")).toBe("XYZ");
  });

  test("a malformed or oversized attr never blocks the OAuth start", async () => {
    for (const attr of ["{not json", "x".repeat(4000), ""]) {
      calls.length = 0;
      const res = await oauthState({ provider: "google", attr });
      expect(res.status).toBe(200);
      expect(calls.some((c) => c.path === "/api/oauth/state")).toBe(true);
    }
  });
});
