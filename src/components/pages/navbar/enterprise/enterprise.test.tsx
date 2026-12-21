import type { GalleryModel } from "@/components/pages/navbar/home/model-gallery";
import { ANALYTICS_EVENTS, sanitizeEventProps } from "@/lib/analytics";
import { queryKeys } from "@/lib/react-query/keys";
import {
  BILINGUAL_SEO_LOCALES,
  getPageMetadata,
  getSeoTimestamps,
  isBilingualSeoLocale,
} from "@/lib/seo/metadata";
import { buildWebPageSchema } from "@/lib/seo/structured-data";
import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
  QueryClientProvider,
  type DehydratedState,
} from "@tanstack/react-query";
import { describe, expect, test } from "bun:test";
import { IntlMessageFormat } from "intl-messageformat";
import { NextIntlClientProvider } from "next-intl";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import en from "../../../../../public/i18n/en.json";
import zh from "../../../../../public/i18n/zh-CN.json";
import { EnterpriseContactForm } from "./enterprise-contact-form";
import { EnterpriseInquiryProvider } from "./inquiry-context";
import { PriceGlance } from "./price-glance";

const HERE = import.meta.dir;
const I18N = join(HERE, "../../../../../public/i18n");
const LOCALES = readdirSync(I18N)
  .filter((file) => file.endsWith(".json"))
  .map((file) => file.replace(/\.json$/, ""));

type Tree = { [key: string]: Tree | string };
const load = (locale: string): Tree =>
  JSON.parse(readFileSync(join(I18N, `${locale}.json`), "utf8"));

function leaves(node: Tree, prefix = ""): [string, string][] {
  return Object.entries(node).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === "string" ? [[path, value]] : leaves(value, path);
  });
}

const inScope = (key: string) =>
  key.startsWith("ENTERPRISE.") ||
  key === "NAV.ENTERPRISE" ||
  key === "FOOTER.ENTERPRISE";
const scoped = (locale: string) =>
  new Map(leaves(load(locale)).filter(([key]) => inScope(key)));

const ICU_VALUES = {
  appName: "Wanmo",
  countKind: "known",
  count: "92",
  price: "$1.00",
  field: "name",
  max: 100,
  privacy: (chunks: unknown) => String(chunks),
};

const format = (locale: string, key: string, values: object = ICU_VALUES) =>
  String(
    new IntlMessageFormat(scoped(locale).get(key) ?? "", locale).format(values),
  );

describe("enterprise copy: 18 locales", () => {
  const reference = scoped("en");

  test("there are 18 locales and the namespace is not empty", () => {
    expect(LOCALES).toHaveLength(18);
    expect(reference.size).toBeGreaterThan(150);
  });

  for (const locale of LOCALES)
    test(`${locale}: same keys as en, valid ICU, nothing empty`, () => {
      const own = scoped(locale);
      expect([...own.keys()].sort()).toEqual([...reference.keys()].sort());
      for (const message of own.values()) {
        expect(message.trim().length).toBeGreaterThan(0);
        expect(() =>
          new IntlMessageFormat(message, locale).format(ICU_VALUES),
        ).not.toThrow();
      }
    });

  test("the 16 untranslated locales carry the English page copy", () => {
    for (const locale of LOCALES) {
      if (isBilingualSeoLocale(locale)) continue;
      expect(scoped(locale).get("ENTERPRISE.HERO.TITLE")).toBe(
        reference.get("ENTERPRISE.HERO.TITLE"),
      );
    }
    expect(scoped("zh-CN").get("ENTERPRISE.HERO.TITLE")).toBe(
      "为企业应用接入多家大模型 API",
    );
  });

  test("all ten FAQ pairs exist in en and zh-CN", () => {
    for (const locale of ["en", "zh-CN"])
      for (let n = 1; n <= 10; n++) {
        expect(scoped(locale).get(`ENTERPRISE.FAQ.Q${n}`)).toMatch(/[?？]$/);
        expect(scoped(locale).get(`ENTERPRISE.FAQ.A${n}`)).toMatch(/[.。]$/);
      }
  });
});

describe("enterprise copy: one model count everywhere", () => {
  const KEYS = [
    "ENTERPRISE.META.DESCRIPTION",
    "ENTERPRISE.HERO.BODY",
    "ENTERPRISE.MODELS.TITLE",
    "ENTERPRISE.FAQ.A1",
  ];

  test("the live count is printed as it is", () => {
    for (const key of KEYS) {
      expect(format("en", key)).toContain("92 models");
      expect(format("zh-CN", key)).toContain("92 模型");
    }
    const values = { ...ICU_VALUES, count: "42" };
    for (const key of KEYS) {
      expect(format("en", key, values)).toContain("42 models");
      expect(format("en", key, values)).not.toContain("92");
      expect(format("zh-CN", key, values)).toContain("42 模型");
    }
  });

  test("an unknown count removes the number", () => {
    const values = { ...ICU_VALUES, countKind: "multiple", count: "" };
    for (const key of KEYS) {
      expect(format("en", key, values)).toMatch(/leading multimodal models/i);
      expect(format("en", key, values)).not.toMatch(/\d/);
      expect(format("zh-CN", key, values)).toContain("主流多模态模型");
      expect(format("zh-CN", key, values)).not.toMatch(/\d/);
    }
    expect(format("en", "ENTERPRISE.MODELS.TITLE", values)).toBe(
      "Leading multimodal models for different workloads",
    );
  });

  test("no message types a model count", () => {
    for (const locale of LOCALES)
      for (const [key, message] of scoped(locale)) {
        const bare = message.replace(/\{[^{}]*\}/g, "");
        expect(
          `${locale} ${key}: ${/\d+\+?\s*(models|模型)/i.test(bare)}`,
        ).toBe(`${locale} ${key}: false`);
      }
  });
});

describe("enterprise copy: redlines", () => {
  const copy = (locale: string) =>
    [...scoped(locale)].filter(([key]) => key.startsWith("ENTERPRISE."));

  test("no certification badge, retention or training promise", () => {
    const banned =
      /SOC ?2|HIPAA|ISO ?\d|GDPR|zero data retention|零数据保留|零保留|never used for training|not used for training|不用于训练|end-to-end encrypt|端到端加密|金融级|医疗合规|数据绝不出境/i;
    for (const locale of ["en", "zh-CN"])
      for (const [key, message] of copy(locale))
        expect(`${key}: ${banned.test(message)}`).toBe(`${key}: false`);
  });

  test("the only figures are the one policy: \u00a510,000 and 5%", () => {
    for (const locale of ["en", "zh-CN"])
      for (const [key, message] of copy(locale)) {
        // Every percentage is the policy's 5%.
        expect(`${key}: ${message.match(/\d+(\.\d+)?\s?%/g) ?? []}`).toMatch(
          /: (5%(,5%)*)?$/,
        );
        // Every amount is the threshold, apart from the form's budget ranges.
        if (!key.startsWith("ENTERPRISE.CONTACT.SPEND_OPTION."))
          expect(
            `${key}: ${message.match(/[$\u00a5\u20ac]\s?[\d,]+/g) ?? []}`,
          ).toMatch(/: (\u00a510,000(,\u00a510,000)*)?$/);
        expect(
          `${key}: ${/\d[\d,]*\+? (customers|companies|teams)|\u5bb6\u4f01\u4e1a|\u4f4d\u5ba2\u6237|99\.\d/.test(message)}`,
        ).toBe(`${key}: false`);
      }
  });

  test("subscription allowances are never called non-expiring", () => {
    expect(format("en", "ENTERPRISE.FAQ.A3")).toContain(
      "unused allowances do not roll over",
    );
    expect(format("zh-CN", "ENTERPRISE.FAQ.A3")).toContain("未用额度不结转");
  });

  test("planned capabilities say so in their own text", () => {
    expect(format("en", "ENTERPRISE.PRICING.DEDICATED_STATUS")).toBe(
      "Planned; technical review required",
    );
    expect(format("zh-CN", "ENTERPRISE.PRICING.DEDICATED_STATUS")).toBe(
      "规划中，需技术评估",
    );
    expect(
      format("en", "ENTERPRISE.CONTACT.INTEREST_OPTION.TEAM_WALLET"),
    ).toContain("(planned)");
    expect(
      format("zh-CN", "ENTERPRISE.CONTACT.INTEREST_OPTION.DEDICATED_POOL"),
    ).toContain("规划中");
  });
});

describe("enterprise copy: the commercial policy", () => {
  const POLICY = {
    en: "Top up \u00a510,000+ (or USD equivalent) in a single or cumulative payment to receive an extra 5% credit bonus with invoice tax absorbed by us; invoices below that threshold carry a standard 5% tax fee.",
    "zh-CN":
      "\u5355\u6b21\u6216\u7d2f\u8ba1\u5145\u503c\u6ee1 \u00a510,000\uff08\u6216\u7b49\u503c USD\uff09\uff0c\u989d\u5916\u52a0\u8d60 5% \u989d\u5ea6\uff0c\u4e14\u5f00\u7968\u7a0e\u8d39\u7531\u6211\u65b9\u627f\u62c5\uff1b\u672a\u8fbe\u95e8\u69db\u5982\u9700\u5f00\u7968\uff0c\u9ed8\u8ba4\u52a0\u6536 5% \u7a0e\u52a1\u6210\u672c\u3002",
  };

  test("the exact policy sentence is the pricing lead and FAQ answer 2", () => {
    for (const locale of LOCALES) {
      const expected = locale === "zh-CN" ? POLICY["zh-CN"] : POLICY.en;
      expect(scoped(locale).get("ENTERPRISE.PRICING.BODY")).toBe(expected);
      expect(scoped(locale).get("ENTERPRISE.FAQ.A2")).toBe(expected);
    }
  });

  test("the summary cards and the invoice answer carry both sides of it", () => {
    const en = (key: string) => format("en", `ENTERPRISE.${key}`);
    const zhCopy = (key: string) => format("zh-CN", `ENTERPRISE.${key}`);
    expect(en("PRICING.BONUS_BODY")).toMatch(
      /\u00a510,000.*extra 5% credit.*invoice tax is absorbed by us/,
    );
    expect(en("PRICING.BELOW_BODY")).toMatch(/below the threshold.*5% tax fee/);
    expect(en("FAQ.A7")).toMatch(/absorbed by us.*5% tax fee/);
    expect(en("HERO.FACT_BONUS")).toContain("5%");
    expect(en("HERO.FACT_INVOICE")).toContain("\u00a510,000");
    expect(zhCopy("PRICING.BONUS_BODY")).toMatch(
      /\u00a510,000.*\u52a0\u8d60 5% \u989d\u5ea6.*\u5f00\u7968\u7a0e\u8d39\u7531\u6211\u65b9\u627f\u62c5/,
    );
    expect(zhCopy("PRICING.BELOW_BODY")).toContain(
      "\u52a0\u6536 5% \u7a0e\u52a1\u6210\u672c",
    );
    expect(zhCopy("FAQ.A7")).toMatch(
      /\u7531\u6211\u65b9\u627f\u62c5.*\u52a0\u6536 5%/,
    );
  });

  test("no quote-only or invented term survives", () => {
    const banned =
      /written quote|quote required|volume discount|channel fee|\u4e66\u9762\u62a5\u4ef7|\u62a5\u4ef7\u9700\u786e\u8ba4|\u91cf\u7ea7\u6298\u6263|\u6e20\u9053\u8d39\u7528/i;
    for (const locale of LOCALES)
      for (const [key, message] of scoped(locale))
        expect(`${locale} ${key}: ${banned.test(message)}`).toBe(
          `${locale} ${key}: false`,
        );
  });
});

describe("enterprise page: no pool routing, no licence talk", () => {
  const NOISE =
    /AGPL|\u5355\u6c60|shared pool|priority routing|\u4f18\u5148\u7ea7\u8def\u7531|\u5171\u4eab\u6c60|open[- ]source|source code|\u5f00\u6e90|\u6e90\u7801/i;

  test("no ENTERPRISE message in any of the 18 locales", () => {
    for (const locale of LOCALES)
      for (const [key, message] of scoped(locale))
        if (key.startsWith("ENTERPRISE."))
          expect(`${locale} ${key}: ${NOISE.test(message)}`).toBe(
            `${locale} ${key}: false`,
          );
  });

  test("no page source file, and no link to the repository", () => {
    for (const file of readdirSync(HERE).filter(
      (name) => /\.tsx?$/.test(name) && !name.includes(".test."),
    )) {
      const source = readFileSync(join(HERE, file), "utf8");
      expect(`${file}: ${NOISE.test(source)}`).toBe(`${file}: false`);
      expect(`${file}: ${source.includes("githubUrl")}`).toBe(`${file}: false`);
    }
    const route = readFileSync(
      join(HERE, "../../../../app/[locale]/(navbar)/enterprise/page.tsx"),
      "utf8",
    );
    expect(NOISE.test(route)).toBe(false);
  });

  test("the retired keys are gone everywhere", () => {
    for (const locale of LOCALES)
      for (const key of [
        "ENTERPRISE.HERO.FACT_ROUTING",
        "ENTERPRISE.HERO.FACT_LICENSE",
        "ENTERPRISE.SECURITY.SOURCE_TITLE",
        "ENTERPRISE.SECURITY.SOURCE_BODY",
        "ENTERPRISE.SECURITY.LINK_SOURCE",
        "ENTERPRISE.PRICING.USAGE_STATUS",
      ])
        expect(`${locale} ${key}: ${scoped(locale).has(key)}`).toBe(
          `${locale} ${key}: false`,
        );
  });
});

// The design charter gate (03-design-gate.sh) lists directories and
// namespaces by hand. These are the same nine checks, applied to this page.
describe("design charter on the enterprise page", () => {
  const sources = readdirSync(HERE)
    .filter((file) => file.endsWith(".tsx") && !file.includes(".test."))
    .map((file) => [file, readFileSync(join(HERE, file), "utf8")] as const);
  const CODE_RULES: [string, RegExp][] = [
    ["R1 arbitrary font size", /text-\[[0-9.]+(px|rem)\]/],
    ["R2 micro text < 12px", /text-\[(8|9|10|11)px\]/],
    ["R3 pseudo-HUD classes", /matrix-(hud-card|term-bar|kicker|badge|pulse)/],
    ["R3 pseudo-HUD literals", /NODE \/\/ |\/\/ TELEMETRY|'\/\/ /],
    ["R4 wide tracking", /tracking-\[0\.(0[6-9]|[1-9][0-9]*)em\]/],
    ["R4 uppercase labels", /(^|[ "])uppercase([ "]|$)/m],
    ["0px corners: no rounded utility", /\brounded(-[a-z0-9[\]-]+)?\b/],
  ];

  test("the page has source files to check", () => {
    expect(sources.length).toBeGreaterThanOrEqual(4);
  });

  for (const [name, rule] of CODE_RULES)
    test(name, () => {
      for (const [file, source] of sources)
        expect(`${file}: ${rule.test(source)}`).toBe(`${file}: false`);
    });

  const flat = (locale: string) =>
    [...scoped(locale)].map(([key, message]) => `${key}: ${message}`);

  test("R8 zh cliche blacklist", () => {
    const rule =
      /完美适配|赋能|一站式|无缝|极致|全方位|革命性|颠覆|重新定义|口头承诺|零错误|助力|打造|全链路|生产级|企业级|轻松|只需/;
    expect(flat("zh-CN").filter((line) => rule.test(line))).toEqual([]);
  });

  test("R8 en cliche blacklist", () => {
    const rule =
      /seamless|empower|unlock|supercharge|cutting-edge|next-gen|revolution|effortless|world-class|game.chang|leverage|elevate|robust/i;
    expect(flat("en").filter((line) => rule.test(line))).toEqual([]);
  });

  test("R3 '//' kicker in copy", () => {
    expect(flat("zh-CN").filter((line) => /: .*\/\/ /.test(line))).toEqual([]);
    expect(flat("en").filter((line) => /: .*\/\/ /.test(line))).toEqual([]);
  });
});

describe("page structure", () => {
  const page = readFileSync(join(HERE, "enterprise.tsx"), "utf8");

  test("exactly one h1", () => {
    expect(page.match(/<h1[\s>]/g)).toHaveLength(1);
  });

  test("the nine modules are in PRD order, each with its anchor", () => {
    const anchors = [
      'id="overview"',
      'id="pricing-glance"',
      'id="enterprise-pricing"',
      'id="scale"',
      'id="teams"',
      'id="models"',
      'id="security"',
      'id="faq"',
      "id={ENTERPRISE_CONTACT_ID}",
    ];
    const positions = anchors.map((anchor) => page.indexOf(anchor));
    expect(positions.every((position) => position > 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  test("no dead link and no external link", () => {
    expect(page).not.toMatch(/href="#"/);
    expect(page).not.toContain('target="_blank"');
  });

  test("the policy section leads with the policy and has its three cards", () => {
    const section = page.slice(
      page.indexOf('id="enterprise-pricing"'),
      page.indexOf('id="scale"'),
    );
    expect(section.match(/<article/g)).toHaveLength(3);
    for (const key of [
      "ENTERPRISE.PRICING.BODY",
      "ENTERPRISE.PRICING.BONUS_BODY",
      "ENTERPRISE.PRICING.BELOW_BODY",
      "ENTERPRISE.PRICING.DEDICATED_BODY",
    ])
      expect(section).toContain(`t("${key}")`);
  });

  test("the FAQ is native details/summary, so every answer is server HTML", () => {
    expect(page).toContain("<details");
    expect(page).toContain("<summary");
  });
});

const model = (over: Partial<GalleryModel>): GalleryModel => ({
  model_name: "x",
  vendor: "OpenAI",
  vendor_id: 1,
  type: "text",
  tags: [],
  release_ts: 1,
  is_free: false,
  online: true,
  input_price: 1,
  output_price: 2,
  fixed_price: 0,
  is_fixed_price: false,
  chat: true,
  supported_endpoint_types: ["openai"],
  ...over,
});

const CATALOG = {
  counts: { models: 90, free: 0, paid: 90, vendors: 4 },
  vendors: [],
  models: [
    model({
      model_name: "gpt-6",
      release_ts: 50,
      public_price: {
        tier: "default",
        ratio: 1,
        unit: "usd_per_million_tokens",
        rates: { input: 2, output: 8, cache_read: 0.2 },
        // A verified provider list price above ours: the row's badge.
        comparison: {
          kind: "provider_official",
          rates: { input: 2.5, output: 10, cache_read: 0.25 },
          source_url: "https://openai.com/api/pricing",
          source_checked_at: "2026-11-28",
        },
        price_updated_at: "2026-11-20T00:00:00Z",
      },
    }),
    // Premium re-packs and an older generation: none may reach the table.
    model({ model_name: "gpt-6-pro", release_ts: 60, output_price: 90 }),
    model({ model_name: "gpt-5.5-pro", release_ts: 45, output_price: 80 }),
    model({ model_name: "gpt-5.5", release_ts: 44 }),
    model({
      model_name: "claude-opus-5",
      vendor: "Anthropic",
      release_ts: 50,
      supported_endpoint_types: ["anthropic"],
      input_price: 3,
      output_price: 15,
    }),
    model({
      model_name: "gemini-3-pro",
      vendor: "Google",
      release_ts: 50,
      supported_endpoint_types: ["gemini"],
      public_price: {
        tier: "default",
        ratio: 1,
        unit: "usd_per_million_tokens",
        rates: { input: 2, output: 12 },
      },
    }),
    model({
      model_name: "doubao-seedream-5-5",
      vendor: "ByteDance",
      type: "image",
      is_fixed_price: true,
      fixed_price: 0.03,
      supported_endpoint_types: ["image-generation"],
    }),
  ],
};

function catalogState(catalog?: unknown): DehydratedState {
  const server = new QueryClient();
  if (catalog) server.setQueryData(queryKeys.pricingCatalog(), catalog);
  return dehydrate(server);
}

function render(
  node: ReactNode,
  state: DehydratedState,
  locale: "en" | "zh-CN" = "en",
) {
  return renderToString(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "en" ? en : zh}
      timeZone="UTC"
    >
      <QueryClientProvider client={new QueryClient()}>
        <HydrationBoundary state={state}>
          <EnterpriseInquiryProvider>{node}</EnterpriseInquiryProvider>
        </HydrationBoundary>
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

const plain = (html: string) =>
  html
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

describe("pricing at a glance (server render)", () => {
  test("the seven column headers, in order, in both languages", () => {
    const headers = (html: string) =>
      [...html.matchAll(/<th scope="col"[^>]*>([^<]*)<\/th>/g)].map(
        (m) => m[1],
      );
    expect(headers(render(<PriceGlance />, catalogState(CATALOG)))).toEqual([
      "Model",
      "API",
      "Input",
      "Output",
      "Cache",
      "Unit",
      "Updated",
    ]);
    expect(
      headers(render(<PriceGlance />, catalogState(CATALOG), "zh-CN")),
    ).toEqual(["模型", "协议", "输入", "输出", "缓存", "单位", "更新时间"]);
  });

  test("rows show catalog prices, units, protocols and the source date", () => {
    const html = render(<PriceGlance />, catalogState(CATALOG));
    const text = plain(html);
    expect(text).toContain(
      "gpt-6 20% off OpenAI OpenAI $2.00 $8.00 Read $0.20 USD per 1M tokens 2026-11-20",
    );
    expect(html).toContain('<time dateTime="2026-11-20">2026-11-20</time>');
    // Legacy row: cache unknown and no source date.
    expect(text).toContain(
      "claude-opus-5 Anthropic Anthropic $3.00 $15.00 See details USD per 1M tokens See pricing details",
    );
    // Offer without cache rates: cache does not apply.
    expect(text).toContain(
      "gemini-3-pro Google Gemini $2.00 $12.00 N/A USD per 1M tokens",
    );
  });

  test("a live percent-off badge only where the catalog verifies a saving", () => {
    const html = render(<PriceGlance />, catalogState(CATALOG));
    const badges = [...html.matchAll(/>(?:<!-- -->)?(\d+)(?:<!-- -->)?% off</g)];
    expect(badges.map((match) => match[1])).toEqual(["20"]);
    expect(html.indexOf("20% off")).toBeGreaterThan(html.indexOf(">gpt-6<"));
    expect(html.indexOf("20% off")).toBeLessThan(html.indexOf(">claude-opus-5<"));
    // The figure follows the catalog: a different list price, a different
    // badge; no comparison, no badge.
    const cheaper = structuredClone(CATALOG);
    cheaper.models[0].public_price!.comparison!.rates = {
      input: 4,
      output: 16,
      cache_read: 0.4,
    };
    expect(plain(render(<PriceGlance />, catalogState(cheaper)))).toContain(
      "gpt-6 50% off OpenAI",
    );
    // A list price nobody dated is not verified: no badge.
    const undated = structuredClone(CATALOG);
    delete undated.models[0].public_price!.comparison!.source_checked_at;
    expect(plain(render(<PriceGlance />, catalogState(undated)))).not.toMatch(
      /\d+% off/,
    );
    const none = structuredClone(CATALOG);
    delete none.models[0].public_price!.comparison;
    expect(plain(render(<PriceGlance />, catalogState(none)))).not.toMatch(
      /\d+% off/,
    );
  });

  test("one current flagship line per vendor: no pro pile-up", () => {
    const html = render(<PriceGlance />, catalogState(CATALOG));
    const rows = [
      ...html.matchAll(/<th scope="row"[^>]*>.*?<a[^>]*>([^<]+)</g),
    ];
    expect(rows.map((match) => match[1])).toEqual([
      "gpt-6",
      "claude-opus-5",
      "gemini-3-pro",
    ]);
    expect(html).not.toContain("gpt-6-pro");
    expect(html).not.toContain("gpt-5.5");
    // An image model is not a flagship text row while the six vendors exist.
    expect(html).not.toContain("doubao-seedream-5-5");
  });

  test("every row links to its model page; no price is zero", () => {
    const html = render(<PriceGlance />, catalogState(CATALOG));
    for (const path of [
      "/en/models/openai/gpt-6",
      "/en/models/anthropic/claude-opus-5",
      "/en/models/google/gemini-3-pro",
    ])
      expect(html).toContain(`href="${path}"`);
    expect(plain(html)).not.toMatch(/\$0(\.0+)?(\s|$)/);
  });

  test("zh-CN uses its own fallback words", () => {
    const text = plain(render(<PriceGlance />, catalogState(CATALOG), "zh-CN"));
    expect(text).toContain("不适用");
    expect(text).toContain("查看详情");
    expect(text).toContain("以价格详情为准");
    expect(text).toContain("读取 $0.20");
  });

  test("an empty catalog shows the unavailable line and no table", () => {
    const state = catalogState({ ...CATALOG, models: [] });
    const html = render(<PriceGlance />, state);
    expect(html).not.toContain("<table");
    expect(plain(html)).toBe(
      "Prices are unavailable here. Check the pricing page for current rates.",
    );
    expect(plain(render(<PriceGlance />, state, "zh-CN"))).toBe(
      "当前无法读取价格，请前往价格页核对。",
    );
  });

  test("a failed prefetch renders a reserved, empty block: no sample prices", () => {
    const html = render(<PriceGlance />, catalogState());
    expect(html).not.toContain("<table");
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("min-h-40");
    expect(html).not.toContain("$");
  });

  test("hydration parity: the same state renders the same markup", () => {
    for (const locale of ["en", "zh-CN"] as const) {
      const state = catalogState(CATALOG);
      expect(render(<PriceGlance />, state, locale)).toBe(
        render(<PriceGlance />, state, locale),
      );
    }
  });
});

describe("inquiry form (server render)", () => {
  const html = render(<EnterpriseContactForm />, catalogState());

  test("every field has a label bound to its control", () => {
    for (const field of [
      "name",
      "email",
      "company",
      "region",
      "monthlySpend",
      "teamSize",
      "message",
    ]) {
      expect(html).toContain(`for="enterprise-${field}"`);
      expect(html).toContain(`id="enterprise-${field}"`);
    }
    expect(html).toContain('id="enterprise-interests"');
    expect(html).toContain('id="enterprise-consent"');
    expect(html).toContain("<legend");
  });

  test("nothing is pre-selected: budget, consent and requirements start empty", () => {
    expect(html).not.toMatch(/<input[^>]*checked=""/);
    expect(html).toMatch(
      /<option value="" selected="">Select a range<\/option>/,
    );
    expect(html).toMatch(
      /<option value="" selected="">Select a region<\/option>/,
    );
  });

  test("the budget and requirement options are the PRD's, in order", () => {
    const text = plain(html);
    expect(text).toContain(
      "Under $1,000 $1,000–$4,999 $5,000–$19,999 $20,000 or more Not sure",
    );
    expect(text).toContain(
      "Volume pricing Team wallet (planned) Dedicated pool (planned) Contracts and invoices Technical support Other",
    );
  });

  test("a polite live region announces the result; the honeypot is hidden", () => {
    expect(html).toMatch(/role="status" aria-live="polite"/);
    expect(html).toMatch(
      /<div aria-hidden="true" class="sr-only">.*name="website"[^>]*tabindex="-1"|<div aria-hidden="true" class="sr-only">.*tabindex="-1"[^>]*name="website"/s,
    );
    expect(html).toContain('autoComplete="off"');
  });

  test("the consent text links to the privacy policy", () => {
    expect(html).toContain('href="/en/privacy"');
    expect(plain(html)).toContain(
      "I agree to Wanmo processing this inquiry under its Privacy Policy and contacting me about this inquiry.",
    );
  });

  test("region names are not in the server HTML (they come from the browser)", () => {
    expect(html).not.toContain('value="TW"');
    expect(html).toContain('value="other"');
  });

  test("the form never writes to the URL or to browser storage", () => {
    const source = readFileSync(
      join(HERE, "enterprise-contact-form.tsx"),
      "utf8",
    );
    const context = readFileSync(join(HERE, "inquiry-context.tsx"), "utf8");
    for (const code of [source, context])
      expect(code).not.toMatch(
        /localStorage|sessionStorage|useSearchParams|router\.|history\.(push|replace)State|location\.(hash|search|href)/,
      );
    expect(source).toContain('options={{ action: "enterprise_contact" }}');
  });

  test("hydration parity", () => {
    expect(render(<EnterpriseContactForm />, catalogState())).toBe(html);
  });
});

describe("analytics: enterprise funnel events", () => {
  test("the five events exist", () => {
    for (const name of [
      "enterprise_view",
      "enterprise_cta_click",
      "enterprise_form_start",
      "enterprise_form_submit",
      "enterprise_form_result",
    ])
      expect(Object.hasOwn(ANALYTICS_EVENTS, name)).toBe(true);
  });

  test("only locale, cta, source, result and error_category are ever declared", () => {
    const allowed = ["locale", "cta", "source", "result", "error_category"];
    for (const [name, schema] of Object.entries(ANALYTICS_EVENTS)) {
      if (!name.startsWith("enterprise_")) continue;
      for (const key of Object.keys(schema.properties))
        expect(allowed).toContain(key);
    }
  });

  test("form input can never ride along", () => {
    expect(
      sanitizeEventProps("enterprise_form_result", {
        locale: "zh-CN",
        cta: "hero",
        source: "enterprise",
        result: "validation_failed",
        error_category: "validation",
        email: "buyer@example.com",
        company: "Example Company",
        name: "Avery",
        message: "our budget is confidential",
        turnstile: "token",
        url: "https://wanmo.ai/en/enterprise?x=1",
      }),
    ).toEqual({
      locale: "zh-CN",
      cta: "hero",
      source: "enterprise",
      result: "validation_failed",
      error_category: "validation",
    });
  });

  test("values outside the enums are dropped", () => {
    expect(
      sanitizeEventProps("enterprise_cta_click", {
        locale: "Example Company",
        cta: "Example Company",
        source: "newsletter",
      }),
    ).toEqual({});
    expect(
      sanitizeEventProps("enterprise_form_result", {
        locale: "en",
        cta: "direct",
        source: "enterprise",
        result: "sent",
      }),
    ).toEqual({
      locale: "en",
      cta: "direct",
      source: "enterprise",
      result: "sent",
    });
  });
});

describe("SEO: indexing, hreflang and structured data", () => {
  const meta = (locale: "en" | "zh-CN" | "de") =>
    getPageMetadata({
      locale,
      href: "/enterprise",
      title: "t",
      description: "d",
      keywords: "k",
      locales: BILINGUAL_SEO_LOCALES,
      robots: isBilingualSeoLocale(locale),
    });

  test("en and zh-CN are indexed with a self canonical and mutual hreflang", () => {
    for (const locale of ["en", "zh-CN"] as const) {
      const metadata = meta(locale);
      expect(metadata.alternates?.canonical).toBe(`/${locale}/enterprise`);
      expect(metadata.alternates?.languages).toEqual({
        en: "/en/enterprise",
        "zh-CN": "/zh-CN/enterprise",
        "x-default": "/en/enterprise",
      });
      expect(metadata.robots).toMatchObject({ index: true, follow: true });
    }
  });

  test("an untranslated locale renders but is noindex, with its own canonical", () => {
    const metadata = meta("de");
    expect(metadata.robots).toMatchObject({ index: false, follow: true });
    expect(metadata.alternates?.canonical).toBe("/de/enterprise");
    expect(Object.keys(metadata.alternates?.languages ?? {})).toEqual([
      "en",
      "zh-CN",
      "x-default",
    ]);
  });

  test("the registry dates the page", () => {
    expect(getSeoTimestamps("page/enterprise")).toEqual({
      published: "2026-11-30",
      modified: "2026-11-30",
    });
  });

  test("WebPage JSON-LD carries no offer, rating, review or certification", () => {
    const schema = buildWebPageSchema({
      locale: "zh-CN",
      path: "/zh-CN/enterprise",
      name: "n",
      description: "d",
      datePublished: "2026-11-30",
      dateModified: "2026-11-30",
    });
    expect(schema["@type"]).toBe("WebPage");
    expect(schema.url).toMatch(/^https?:\/\/[^/]+\/zh-CN\/enterprise$/);
    expect(schema["@id"]).toBe(schema.url);
    expect(schema.inLanguage).toBe("zh-CN");
    expect(JSON.stringify(schema)).not.toMatch(
      /Offer|price|Rating|Review|award|hasCredential|certif/i,
    );
  });
});
