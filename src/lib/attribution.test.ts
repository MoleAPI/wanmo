import { afterEach, describe, expect, test } from "bun:test";
import {
  ATTRIBUTION_COOKIE,
  ATTRIBUTION_MAX_AGE,
} from "@/lib/config/constants";
import {
  apexHost,
  ATTRIBUTION_QUERY_MAX_BYTES,
  attributionUtmSource,
  buildAttributionCookieString,
  captureAttribution,
  CLICK_ID_PRIORITY,
  encodeAttributionCookie,
  extractVisitTouch,
  isOwnHost,
  mergeAttribution,
  ownAttributionHosts,
  parseAttributionCookie,
  readAttributionCookie,
  sanitizeAttributionText,
  sanitizeClickIdType,
  sanitizeLandingPath,
  sanitizeReferrerHost,
  sanitizeTouch,
  serializeAttributionForQuery,
  toAttributionPayload,
  type AttributionCookie,
  type AttributionTouch,
  type AttributionVisit,
} from "@/lib/attribution";

const OWN = ["wanmo.ai", "localhost"];

function visit(overrides: Partial<AttributionVisit> = {}): AttributionVisit {
  return {
    pathname: "/en/pricing",
    search: "",
    referrer: "",
    ownHosts: OWN,
    now: 1_795_847_000,
    ...overrides,
  };
}

/** Runs one visit through extract + merge, like captureAttribution does. */
function step(existing: AttributionCookie | null, v: AttributionVisit) {
  return mergeAttribution(existing, extractVisitTouch(v));
}

function touch(overrides: Partial<AttributionTouch> = {}): AttributionTouch {
  return {
    ...sanitizeTouch({}),
    landing_path: "/en",
    seen_at: 1,
    ...overrides,
  };
}

describe("cookie contract", () => {
  test("name and 90-day lifetime match the spec", () => {
    expect(ATTRIBUTION_COOKIE).toBe("wanmo_attr");
    expect(ATTRIBUTION_MAX_AGE).toBe(7_776_000);
  });

  test("cookie string carries Path, Max-Age, SameSite=Lax and Secure only on HTTPS", () => {
    const value = step(null, visit())!;
    const https = buildAttributionCookieString(value, true)!;
    const http = buildAttributionCookieString(value, false)!;
    expect(https).toStartWith("wanmo_attr=");
    expect(https).toContain("; Path=/");
    expect(https).toContain("; Max-Age=7776000");
    expect(https).toContain("; SameSite=Lax");
    expect(https).toEndWith("; Secure");
    expect(http).not.toContain("Secure");
    // The value round-trips through the reader.
    const raw = https.split(";")[0];
    expect(readAttributionCookie(`other=1; ${raw}; aff=XYZ`)).toEqual(value);
  });

  test("v1 JSON shape has v, first and last with every touch field", () => {
    const value = step(
      null,
      visit({
        search: "?utm_source=Reddit&gclid=abc",
        referrer: "https://www.reddit.com/r/x",
      }),
    )!;
    expect(value.v).toBe(1);
    expect(Object.keys(value.first).sort()).toEqual(
      [
        "click_id",
        "click_id_type",
        "landing_path",
        "referrer_host",
        "seen_at",
        "utm_campaign",
        "utm_content",
        "utm_medium",
        "utm_source",
        "utm_term",
      ].sort(),
    );
    expect(value.first).toEqual({
      utm_source: "reddit",
      utm_medium: "",
      utm_campaign: "",
      utm_content: "",
      utm_term: "",
      click_id_type: "gclid",
      click_id: "abc",
      landing_path: "/en/pricing",
      referrer_host: "www.reddit.com",
      seen_at: 1_795_847_000,
    });
    expect(value.last).toEqual(value.first);
  });
});

describe("first touch is write-once", () => {
  test("a direct first visit still records first (landing path, timestamp)", () => {
    const value = step(null, visit({ pathname: "/zh-CN/models" }))!;
    expect(value.first.landing_path).toBe("/zh-CN/models");
    expect(value.first.utm_source).toBe("");
    expect(value.first.seen_at).toBe(1_795_847_000);
  });

  test("later UTM, click id and external referrer visits never rewrite first", () => {
    const initial = step(
      null,
      visit({ search: "?utm_source=reddit&utm_campaign=q4", now: 100 }),
    )!;
    const later = [
      visit({ search: "?utm_source=google&utm_medium=cpc", now: 200 }),
      visit({ search: "?fbclid=FB1", now: 300 }),
      visit({ referrer: "https://chatgpt.com/c/1", now: 400 }),
      visit({ pathname: "/en/chat", now: 500 }),
    ];
    let current = initial;
    for (const v of later) current = step(current, v) ?? current;
    expect(current.first).toEqual(initial.first);
    expect(current.first.utm_source).toBe("reddit");
    expect(current.first.seen_at).toBe(100);
  });

  test("first survives a cookie round-trip and a later write", () => {
    const initial = step(null, visit({ search: "?utm_source=reddit" }))!;
    const stored = parseAttributionCookie(encodeAttributionCookie(initial));
    const next = step(stored, visit({ search: "?utm_source=bing" }))!;
    expect(next.first.utm_source).toBe("reddit");
    expect(next.last.utm_source).toBe("bing");
  });
});

describe("last touch moves only on a signal", () => {
  const existing = step(
    null,
    visit({
      search: "?utm_source=reddit",
      referrer: "https://reddit.com",
      now: 1,
    }),
  )!;

  test("direct revisit (no params, no referrer) does not write", () => {
    expect(step(existing, visit({ now: 2 }))).toBeNull();
  });

  test("internal navigation with a same-site referrer does not write", () => {
    for (const referrer of [
      "https://wanmo.ai/en",
      "https://www.wanmo.ai/en/pricing",
      "https://app.wanmo.ai/en/models",
      "http://localhost:3000/en",
    ])
      expect(step(existing, visit({ referrer, now: 2 }))).toBeNull();
  });

  test("current hostname counts as internal even off the brand domain", () => {
    const own = ["wanmo.ai", "preview.example.dev"];
    expect(
      step(
        existing,
        visit({ referrer: "https://preview.example.dev/x", ownHosts: own }),
      ),
    ).toBeNull();
  });

  test("a non-signal param (e.g. ?code=, ?aff=) does not write", () => {
    expect(
      step(existing, visit({ search: "?code=secret&token=t&aff=XYZ" })),
    ).toBeNull();
  });

  test("a new utm_* overwrites last", () => {
    for (const key of [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_content",
      "utm_term",
    ]) {
      const next = step(existing, visit({ search: `?${key}=x`, now: 9 }))!;
      expect(next.last[key as keyof AttributionTouch]).toBe("x");
      expect(next.last.seen_at).toBe(9);
      expect(next.first).toEqual(existing.first);
    }
  });

  test("an ad click id alone overwrites last", () => {
    const next = step(existing, visit({ search: "?msclkid=M1" }))!;
    expect(next.last.click_id_type).toBe("msclkid");
    expect(next.last.click_id).toBe("M1");
    expect(next.last.utm_source).toBe("");
  });

  test("an external referrer alone overwrites last", () => {
    const next = step(
      existing,
      visit({
        referrer: "https://chatgpt.com/share/abc",
        pathname: "/en/models",
      }),
    )!;
    expect(next.last.referrer_host).toBe("chatgpt.com");
    expect(next.last.landing_path).toBe("/en/models");
  });

  test("an empty or whitespace-only utm is no signal", () => {
    expect(
      step(existing, visit({ search: "?utm_source=%20%20&gclid=" })),
    ).toBeNull();
  });
});

describe("click ids", () => {
  test("all seven ids are supported in the spec's priority order", () => {
    expect(CLICK_ID_PRIORITY).toEqual([
      "gclid",
      "fbclid",
      "rdt_cid",
      "ttclid",
      "msclkid",
      "twclid",
      "li_fat_id",
    ]);
  });

  test("each id is detected on its own", () => {
    for (const id of CLICK_ID_PRIORITY) {
      const { touch: t, hasSignal } = extractVisitTouch(
        visit({ search: `?${id}=V-${id}` }),
      );
      expect(t.click_id_type).toBe(id);
      expect(t.click_id).toBe(`V-${id}`);
      expect(hasSignal).toBe(true);
    }
  });

  test("the first id in priority order wins, whatever the URL order", () => {
    const reversed = [...CLICK_ID_PRIORITY].reverse();
    for (let i = 0; i < CLICK_ID_PRIORITY.length; i++) {
      const present = CLICK_ID_PRIORITY.slice(i);
      const search = `?${[...reversed]
        .filter((id) => present.includes(id))
        .map((id) => `${id}=V-${id}`)
        .join("&")}`;
      expect(extractVisitTouch(visit({ search })).touch.click_id_type).toBe(
        CLICK_ID_PRIORITY[i],
      );
    }
  });

  test("an empty higher-priority id falls through to the next one", () => {
    const { touch: t } = extractVisitTouch(
      visit({ search: "?gclid=%20&fbclid=&rdt_cid=R1" }),
    );
    expect(t.click_id_type).toBe("rdt_cid");
    expect(t.click_id).toBe("R1");
  });

  test("click_id_type is allowlisted; unknown types clear the id too", () => {
    expect(sanitizeClickIdType(" GCLID ")).toBe("gclid");
    expect(sanitizeClickIdType("dclid")).toBe("");
    expect(sanitizeClickIdType("li_fat_id_and_more_than_16")).toBe("");
    expect(sanitizeClickIdType(42)).toBe("");
    const t = sanitizeTouch({ click_id_type: "evil", click_id: "123" });
    expect(t.click_id_type).toBe("");
    expect(t.click_id).toBe("");
  });
});

describe("field sanitization", () => {
  test("trims whitespace and strips ASCII control characters and DEL", () => {
    expect(sanitizeAttributionText("  a\u0000b\u001fc\u007fd\n ", 64)).toBe(
      "abcd",
    );
    expect(sanitizeAttributionText("\tx\r\n", 64)).toBe("x");
    // Non-ASCII text is kept.
    expect(sanitizeAttributionText(" 双十一 ", 64)).toBe("双十一");
  });

  test("lowercases utm_source, utm_medium, click_id_type and referrer_host only", () => {
    const t = sanitizeTouch({
      utm_source: "Reddit",
      utm_medium: "Paid_Social",
      utm_campaign: "Q4_Claude",
      utm_content: "Banner_A",
      utm_term: "Claude API",
      click_id_type: "RDT_CID",
      click_id: "AbC123",
      referrer_host: "WWW.Reddit.COM",
    });
    expect(t.utm_source).toBe("reddit");
    expect(t.utm_medium).toBe("paid_social");
    expect(t.click_id_type).toBe("rdt_cid");
    expect(t.referrer_host).toBe("www.reddit.com");
    expect(t.utm_campaign).toBe("Q4_Claude");
    expect(t.utm_content).toBe("Banner_A");
    expect(t.utm_term).toBe("Claude API");
    expect(t.click_id).toBe("AbC123");
  });

  test("clamps every field to its spec limit", () => {
    const long = "x".repeat(600);
    const t = sanitizeTouch({
      utm_source: long,
      utm_medium: long,
      utm_campaign: long,
      utm_content: long,
      utm_term: long,
      click_id_type: "gclid",
      click_id: long,
      landing_path: `/${long}`,
      referrer_host: `${"a".repeat(200)}.com`,
    });
    expect(t.utm_source.length).toBe(64);
    expect(t.utm_medium.length).toBe(64);
    expect(t.utm_campaign.length).toBe(128);
    expect(t.utm_content.length).toBe(128);
    expect(t.utm_term.length).toBe(128);
    expect(t.click_id.length).toBe(128);
    expect(t.landing_path.length).toBe(256);
    expect(t.referrer_host.length).toBeLessThanOrEqual(128);
  });

  test("clamps by code point, never splitting a surrogate pair", () => {
    const emoji = "😀".repeat(70);
    const out = sanitizeAttributionText(emoji, 64);
    expect(Array.from(out).length).toBe(64);
    expect(out).toBe("😀".repeat(64));
  });

  test("wrong-typed fields become empty, seen_at must be a positive number", () => {
    const t = sanitizeTouch({
      utm_source: 5,
      utm_medium: { x: 1 },
      landing_path: null,
      seen_at: "123",
    });
    expect(t.utm_source).toBe("");
    expect(t.utm_medium).toBe("");
    expect(t.landing_path).toBe("");
    expect(t.seen_at).toBe(0);
    expect(sanitizeTouch({ seen_at: 12.9 }).seen_at).toBe(12);
    expect(sanitizeTouch({ seen_at: -1 }).seen_at).toBe(0);
    expect(sanitizeTouch({ seen_at: Number.NaN }).seen_at).toBe(0);
    expect(sanitizeTouch(null)).toEqual(sanitizeTouch({}));
  });

  test("referrer_host keeps only the host of a referrer URL", () => {
    expect(sanitizeReferrerHost("https://www.Reddit.com/r/x?utm=1#y")).toBe(
      "www.reddit.com",
    );
    expect(sanitizeReferrerHost("chatgpt.com")).toBe("chatgpt.com");
    expect(
      sanitizeReferrerHost("https://user:pw@news.ycombinator.com:8443/"),
    ).toBe("news.ycombinator.com");
    expect(sanitizeReferrerHost("example.com.")).toBe("example.com");
    expect(sanitizeReferrerHost("")).toBe("");
    expect(sanitizeReferrerHost("not a host at all ::")).toBe("");
  });
});

describe("landing_path", () => {
  test("strips ?code=, ?token= and any query", () => {
    expect(sanitizeLandingPath("/en/login?code=abc&state=1")).toBe("/en/login");
    expect(sanitizeLandingPath("/en/reset?token=secret")).toBe("/en/reset");
    expect(sanitizeLandingPath("/zh-CN/pricing?utm_source=x")).toBe(
      "/zh-CN/pricing",
    );
  });

  test("strips #hash", () => {
    expect(sanitizeLandingPath("/en/pricing#plan-pro")).toBe("/en/pricing");
    expect(sanitizeLandingPath("/en#x?y")).toBe("/en");
  });

  test("enforces exactly one leading slash", () => {
    expect(sanitizeLandingPath("en/pricing")).toBe("/en/pricing");
    expect(sanitizeLandingPath("//evil.example/x")).toBe("/evil.example/x");
    expect(sanitizeLandingPath("/")).toBe("/");
  });

  test("a full URL keeps only its pathname", () => {
    expect(sanitizeLandingPath("https://wanmo.ai/en/models?token=1")).toBe(
      "/en/models",
    );
  });

  test("clamps to 256 characters", () => {
    const out = sanitizeLandingPath(`/${"a".repeat(400)}?token=x`);
    expect(out.length).toBe(256);
    expect(out).toStartWith("/");
    expect(out).not.toContain("token");
  });

  test("empty or query-only input yields an empty path", () => {
    expect(sanitizeLandingPath("")).toBe("");
    expect(sanitizeLandingPath("?code=1")).toBe("");
    expect(sanitizeLandingPath(undefined)).toBe("");
  });

  test("a captured visit never stores the query string", () => {
    const { touch: t } = extractVisitTouch(
      visit({
        pathname: "/en/login",
        search: "?code=SECRET&token=T&utm_source=x",
      }),
    );
    expect(t.landing_path).toBe("/en/login");
    expect(JSON.stringify(t)).not.toContain("SECRET");
  });
});

describe("own hosts", () => {
  test("apexHost reduces subdomains, keeps single labels and IPs", () => {
    expect(apexHost("staging.example.com")).toBe("example.com");
    expect(apexHost("wanmo.ai")).toBe("wanmo.ai");
    expect(apexHost("localhost")).toBe("localhost");
    expect(apexHost("127.0.0.1")).toBe("127.0.0.1");
  });

  test("site and gateway apex plus the current host are internal", () => {
    // .env.public: NEXT_PUBLIC_URL=https://wanmo.ai, API https://api.wanmo.ai
    const hosts = ownAttributionHosts("preview.example.dev");
    expect(hosts).toContain("wanmo.ai");
    expect(hosts).toContain("preview.example.dev");
    expect(isOwnHost("wanmo.ai", hosts)).toBe(true);
    expect(isOwnHost("api.wanmo.ai", hosts)).toBe(true);
    expect(isOwnHost("notwanmo.ai", hosts)).toBe(false);
    expect(isOwnHost("wanmo.ai.evil.com", hosts)).toBe(false);
    expect(isOwnHost("", hosts)).toBe(false);
  });
});

describe("cookie parsing never throws", () => {
  test("missing, malformed or wrong-version cookies read as null", () => {
    for (const raw of [
      undefined,
      null,
      "",
      "not-json",
      "%E0%A4%A",
      "{}",
      '{"v":2,"first":{}}',
      '{"v":1}',
      '{"v":1,"first":"x"}',
      "[1,2]",
      "null",
    ])
      expect(parseAttributionCookie(raw)).toBeNull();
    expect(readAttributionCookie("")).toBeNull();
    expect(readAttributionCookie("wanmo_attr=%7Bbroken")).toBeNull();
    expect(readAttributionCookie("aff=abc; theme=dark")).toBeNull();
  });

  test("a tampered cookie is re-sanitized on read", () => {
    const raw = encodeURIComponent(
      JSON.stringify({
        v: 1,
        first: {
          utm_source: " EVIL\u0000 ",
          landing_path: "/x?token=leak",
          click_id_type: "bogus",
          click_id: "1",
          seen_at: 5,
        },
      }),
    );
    const parsed = parseAttributionCookie(raw)!;
    expect(parsed.first.utm_source).toBe("evil");
    expect(parsed.first.landing_path).toBe("/x");
    expect(parsed.first.click_id).toBe("");
    // A cookie without last reads last as first.
    expect(parsed.last).toEqual(parsed.first);
  });

  test("readAttributionCookie without a document returns null", () => {
    expect(readAttributionCookie()).toBeNull();
  });

  test("an oversized cookie sheds free text to fit, never exceeding the browser cap", () => {
    const big = "双".repeat(128);
    const value: AttributionCookie = {
      v: 1,
      first: touch({ utm_campaign: big, utm_content: big, utm_term: big }),
      last: touch({ utm_campaign: big, utm_content: big, utm_term: big }),
    };
    const cookie = buildAttributionCookieString(value, true)!;
    expect(
      new TextEncoder().encode(cookie.split(";")[0]).length,
    ).toBeLessThanOrEqual(3800);
    const parsed = readAttributionCookie(cookie.split(";")[0])!;
    expect(parsed.first.landing_path).toBe("/en");
  });
});

describe("payload helpers", () => {
  const cookie: AttributionCookie = {
    v: 1,
    first: touch({
      utm_source: "reddit",
      click_id_type: "rdt_cid",
      click_id: "41",
    }),
    last: touch({
      utm_source: "llms_txt",
      referrer_host: "chatgpt.com",
      seen_at: 2,
    }),
  };

  test("toAttributionPayload drops empty fields and is undefined without a cookie", () => {
    expect(toAttributionPayload(null)).toBeUndefined();
    expect(toAttributionPayload(cookie)).toEqual({
      first: {
        utm_source: "reddit",
        click_id_type: "rdt_cid",
        click_id: "41",
        landing_path: "/en",
        seen_at: 1,
      },
      last: {
        utm_source: "llms_txt",
        referrer_host: "chatgpt.com",
        landing_path: "/en",
        seen_at: 2,
      },
    });
  });

  test("attributionUtmSource prefers last, then first, then direct", () => {
    expect(attributionUtmSource(cookie)).toBe("llms_txt");
    expect(
      attributionUtmSource({ ...cookie, last: touch({ utm_source: "" }) }),
    ).toBe("reddit");
    expect(attributionUtmSource({ v: 1, first: touch(), last: touch() })).toBe(
      "direct",
    );
    expect(attributionUtmSource(null)).toBe("direct");
  });
});

describe("serializeAttributionForQuery (OAuth attr)", () => {
  const bytes = (s: string) => new TextEncoder().encode(s).length;

  test("undefined without input", () => {
    expect(serializeAttributionForQuery(null)).toBeUndefined();
    expect(serializeAttributionForQuery(undefined)).toBeUndefined();
    expect(serializeAttributionForQuery({})).toBeUndefined();
  });

  test("compact JSON of {first,last} with empty fields stripped", () => {
    const value = step(null, visit({ search: "?utm_source=reddit&gclid=G" }))!;
    const next = step(value, visit({ search: "?utm_source=bing", now: 9 }))!;
    const json = serializeAttributionForQuery(next)!;
    expect(JSON.parse(json)).toEqual({
      first: {
        utm_source: "reddit",
        click_id_type: "gclid",
        click_id: "G",
        landing_path: "/en/pricing",
        seen_at: 1_795_847_000,
      },
      last: { utm_source: "bing", landing_path: "/en/pricing", seen_at: 9 },
    });
    expect(json).not.toContain('""');
    expect(json).not.toContain(" ");
  });

  test("default cap is 1500 bytes", () => {
    expect(ATTRIBUTION_QUERY_MAX_BYTES).toBe(1500);
  });

  test("a worst-case cookie is shrunk to <= 1500 UTF-8 bytes, keeping first", () => {
    const big = "双".repeat(128);
    const full = (seen: number) =>
      touch({
        utm_source: "s".repeat(64),
        utm_medium: "m".repeat(64),
        utm_campaign: big,
        utm_content: big,
        utm_term: big,
        click_id_type: "li_fat_id",
        click_id: "c".repeat(128),
        landing_path: `/${"p".repeat(255)}`,
        referrer_host: `${"r".repeat(120)}.com`,
        seen_at: seen,
      });
    const value: AttributionCookie = { v: 1, first: full(1), last: full(2) };
    const json = serializeAttributionForQuery(value)!;
    expect(json).toBeDefined();
    expect(bytes(json)).toBeLessThanOrEqual(1500);
    const parsed = JSON.parse(json);
    expect(parsed.first.utm_source).toBe("s".repeat(64));
    expect(parsed.first.click_id).toBe("c".repeat(128));
  });

  test("an identical last is dropped first (the gateway backfills it)", () => {
    const value = step(null, visit({ search: "?utm_source=x" }))!;
    const json = serializeAttributionForQuery(value, 120)!;
    expect(JSON.parse(json)).toEqual({
      first: {
        utm_source: "x",
        landing_path: "/en/pricing",
        seen_at: 1_795_847_000,
      },
    });
  });

  test("returns undefined when even the smallest form cannot fit", () => {
    const value = step(null, visit({ search: "?utm_source=x" }))!;
    expect(serializeAttributionForQuery(value, 10)).toBeUndefined();
  });

  test("accepts an already-compact payload and re-sanitizes it", () => {
    const json = serializeAttributionForQuery({
      last: { utm_source: " BING ", landing_path: "/a?token=1" },
    })!;
    expect(JSON.parse(json)).toEqual({
      first: { utm_source: "bing", landing_path: "/a" },
      last: { utm_source: "bing", landing_path: "/a" },
    });
  });
});

describe("captureAttribution against a live page", () => {
  type FakeWindow = {
    location: {
      pathname: string;
      search: string;
      hostname: string;
      protocol: string;
      href: string;
    };
    history: {
      replaceState: (...a: unknown[]) => void;
      pushState: (...a: unknown[]) => void;
    };
  };
  let historyCalls: unknown[][] = [];
  let writes: string[] = [];
  let jar = "";

  function install(url: string, referrer = "") {
    const u = new URL(url);
    historyCalls = [];
    writes = [];
    const win: FakeWindow = {
      location: {
        pathname: u.pathname,
        search: u.search,
        hostname: u.hostname,
        protocol: u.protocol,
        href: u.href,
      },
      history: {
        replaceState: (...a) => historyCalls.push(["replace", ...a]),
        pushState: (...a) => historyCalls.push(["push", ...a]),
      },
    };
    const doc = {
      referrer,
      get cookie() {
        return jar;
      },
      set cookie(value: string) {
        writes.push(value);
        const pair = value.split(";")[0];
        const name = pair.split("=")[0];
        const kept = jar
          .split("; ")
          .filter((c) => c && !c.startsWith(`${name}=`));
        jar = [...kept, pair].join("; ");
      },
    };
    Object.assign(globalThis, { window: win, document: doc });
    return win;
  }

  afterEach(() => {
    Reflect.deleteProperty(globalThis, "window");
    Reflect.deleteProperty(globalThis, "document");
    jar = "";
  });

  test("captures utm and click ids without touching the URL or history", () => {
    const url =
      "https://wanmo.ai/en/pricing?utm_source=Reddit&utm_medium=paid_social&gclid=G1&aff=XYZ";
    const win = install(url, "https://www.reddit.com/r/LocalLLaMA");
    const written = captureAttribution({ useReferrer: true })!;
    expect(written.first.utm_source).toBe("reddit");
    expect(written.first.click_id_type).toBe("gclid");
    expect(written.first.referrer_host).toBe("www.reddit.com");
    expect(historyCalls).toEqual([]);
    expect(win.location.search).toBe(
      "?utm_source=Reddit&utm_medium=paid_social&gclid=G1&aff=XYZ",
    );
    expect(win.location.href).toBe(url);
    expect(writes).toHaveLength(1);
    expect(writes[0]).toContain("; Secure");
    expect(readAttributionCookie()).toEqual(written);
  });

  test("HTTP (local dev) writes without Secure", () => {
    install("http://localhost:3000/en?utm_source=x");
    captureAttribution({ useReferrer: true });
    expect(writes[0]).not.toContain("Secure");
    expect(writes[0]).toContain("SameSite=Lax");
  });

  test("a later navigation with the landing referrer replayed does not move last", () => {
    install("https://wanmo.ai/en?utm_source=reddit", "https://reddit.com/");
    const first = captureAttribution({ useReferrer: true })!;
    // SPA navigation: document.referrer still says reddit, the URL has no utm.
    install("https://wanmo.ai/en/models", "https://reddit.com/");
    expect(captureAttribution({ useReferrer: false })).toBeNull();
    expect(writes).toEqual([]);
    expect(readAttributionCookie()!.last).toEqual(first.last);
  });

  test("a return visit from a new campaign moves last and keeps first", () => {
    install("https://wanmo.ai/en?utm_source=reddit");
    const first = captureAttribution({ useReferrer: true })!;
    install("https://wanmo.ai/en/pricing", "https://chatgpt.com/");
    const next = captureAttribution({ useReferrer: true })!;
    expect(next.first).toEqual(first.first);
    expect(next.last.referrer_host).toBe("chatgpt.com");
    expect(next.last.landing_path).toBe("/en/pricing");
  });

  test("without a browser it is a silent no-op", () => {
    expect(captureAttribution({ useReferrer: true })).toBeNull();
  });

  test("a throwing cookie setter never escapes", () => {
    install("https://wanmo.ai/en?utm_source=x");
    Object.defineProperty(globalThis.document, "cookie", {
      get: () => "",
      set: () => {
        throw new Error("blocked");
      },
    });
    expect(captureAttribution({ useReferrer: true })).toBeNull();
  });
});
