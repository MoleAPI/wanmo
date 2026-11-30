import type { GalleryModel } from "@/components/pages/navbar/home/model-gallery";
import { buildAlternativeGraph } from "@/lib/alternatives/json-ld";
import {
  ALTERNATIVE_PAGES,
  alternativeTitle,
  altLocale,
  PROVIDERS,
} from "@/lib/alternatives/pages";
import {
  ALTERNATIVE_SLUGS,
  type AlternativeSlug,
} from "@/lib/alternatives/types";
import { ANALYTICS_EVENTS, sanitizeEventProps } from "@/lib/analytics";
import { env } from "@/lib/config/env";
import { queryKeys } from "@/lib/react-query/keys";
import {
  BILINGUAL_SEO_LOCALES,
  getPageMetadata,
  getSeoTimestamps,
  isBilingualSeoLocale,
} from "@/lib/seo/metadata";
import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
  QueryClientProvider,
  type DehydratedState,
} from "@tanstack/react-query";
import { describe, expect, test } from "bun:test";
import { NextIntlClientProvider, type Locale } from "next-intl";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToString } from "react-dom/server";
import en from "../../../../../public/i18n/en.json";
import zh from "../../../../../public/i18n/zh-CN.json";
import { AlternativePage } from "./alternative-page";
import {
  buildWanmoCatalogRow,
  buildWanmoCatalogRows,
  selectAlternativeModels,
} from "./catalog-rows";

/*
 * Server render of the three pages against a synthetic catalog. Every price
 * below is test input, not a quote from any provider.
 */

const RENDERED_AT = Date.UTC(2026, 10, 30, 12);
const DAY = 86_400_000;

const model = (over: Partial<GalleryModel>): GalleryModel =>
  ({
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
  }) as GalleryModel;

const official = (
  rates: { input?: number; output?: number; fixed?: number },
  checkedAt = "2026-11-29T00:00:00Z",
) => ({
  kind: "provider_official" as const,
  rates,
  source_url: "https://vendor.test/pricing",
  source_checked_at: checkedAt,
});

const textModel = (over: Partial<GalleryModel> = {}, comparison?: unknown) =>
  model({
    model_name: "gpt-6",
    release_ts: 50,
    public_price: {
      tier: "default",
      ratio: 1,
      unit: "usd_per_million_tokens",
      rates: { input: 2, output: 8 },
      price_updated_at: "2026-11-20T00:00:00Z",
      ...(comparison ? { comparison } : {}),
    } as GalleryModel["public_price"],
    ...over,
  });

const IMAGE = model({
  model_name: "doubao-seedream-5-5",
  vendor: "ByteDance",
  type: "image",
  is_fixed_price: true,
  fixed_price: 0.03,
  public_price: {
    tier: "default",
    ratio: 1,
    unit: "usd_per_image",
    rates: { fixed: 0.03 },
    comparison: official({ fixed: 0.04 }),
  } as GalleryModel["public_price"],
});
const VIDEO = model({
  model_name: "veo-9",
  vendor: "Google",
  type: "video",
  is_fixed_price: true,
  fixed_price: 0.1,
  public_price: {
    tier: "default",
    ratio: 1,
    unit: "usd_per_call",
    rates: { fixed: 0.1 },
  } as GalleryModel["public_price"],
});

const catalogOf = (...models: GalleryModel[]) => ({
  counts: { models: models.length, free: 0, paid: models.length, vendors: 3 },
  vendors: [],
  models,
});

function stateOf(catalog?: unknown, readAt = RENDERED_AT - 60_000) {
  const server = new QueryClient();
  if (catalog)
    server.setQueryData(queryKeys.pricingCatalog(), catalog, {
      updatedAt: readAt,
    });
  return dehydrate(server);
}

function render(
  slug: AlternativeSlug,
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
          <AlternativePage
            entry={ALTERNATIVE_PAGES[slug]}
            locale={locale}
            renderedAt={RENDERED_AT}
          />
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
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();

const FRESH = catalogOf(
  textModel({}, official({ input: 4, output: 16 })),
  IMAGE,
  VIDEO,
);
const ALL = ALTERNATIVE_SLUGS.flatMap((slug) =>
  (["en", "zh-CN"] as const).map((locale) => ({
    slug,
    locale,
    content: ALTERNATIVE_PAGES[slug].content(locale),
    html: render(slug, stateOf(FRESH), locale),
  })),
);

describe("page shell (server render, both languages)", () => {
  test("one h1, the spec's, and the two hero anchors resolve", () => {
    for (const page of ALL) {
      const h1 = [...page.html.matchAll(/<h1[^>]*>(.*?)<\/h1>/g)];
      expect(h1).toHaveLength(1);
      expect(plain(h1[0][1])).toBe(page.content.h1);
      expect(page.html).toContain('href="#migrate"');
      expect(page.html).toContain('href="#pricing"');
      expect(page.html).toContain('id="migrate"');
      expect(page.html).toContain('id="pricing"');
    }
  });

  test("sections come in the spec's order", () => {
    const anchors = [
      "overview",
      "reasons",
      "architecture",
      "pricing",
      "options",
      "verified",
      "teams",
      "migrate",
      "faq",
      "next",
    ].map((id) => `id="${id}"`);
    for (const page of ALL) {
      const positions = anchors.map((anchor) => page.html.indexOf(anchor));
      expect(positions.every((position) => position > 0)).toBe(true);
      expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    }
  });

  test("disclosure, check date and breadcrumb are on the first screen", () => {
    const en = plain(ALL[0].html);
    expect(en).toContain("Independent comparison");
    expect(en).toContain("Checked 2026-11-30");
    expect(ALL[0].html).toContain('<time dateTime="2026-11-30">');
    expect(plain(ALL[1].html)).toContain("独立比较");
    expect(plain(ALL[1].html)).toContain("核查于 2026-11-30");
    for (const page of ALL) {
      expect(page.html).toContain('aria-label="Breadcrumb"');
      expect(page.html).toContain(`href="/${page.locale}"`);
    }
  });

  test("every internal link goes to a live route, none to a later wave", () => {
    for (const page of ALL) {
      const hrefs = [...page.html.matchAll(/href="(\/[^"]*)"/g)].map(
        (match) => match[1],
      );
      expect(hrefs.length).toBeGreaterThan(10);
      for (const href of hrefs) {
        expect(href.startsWith(`/${page.locale}`)).toBe(true);
        expect(href).not.toMatch(/ai-image|ai-video|\/create|\/compare\//);
      }
      for (const route of ["/models", "/pricing", "/docs/integrations"])
        expect(hrefs).toContain(`/${page.locale}${route}`);
      expect(page.html).not.toMatch(/href="#"|href=""/);
      expect(page.html).not.toContain("example.invalid");
    }
  });

  test("the two sibling pages are cross-linked, the page itself is not", () => {
    for (const page of ALL) {
      for (const slug of ALTERNATIVE_SLUGS) {
        const href = `href="/${page.locale}/alternatives/${slug}"`;
        expect(page.html.includes(href)).toBe(slug !== page.slug);
      }
    }
  });

  test("external links are the dated official sources, opened safely", () => {
    for (const page of ALL) {
      const competitor = PROVIDERS[ALTERNATIVE_PAGES[page.slug].competitor];
      expect(page.html).toContain(`href="${competitor.sourceUrl}"`);
      const external = [
        ...page.html.matchAll(/<a [^>]*href="https:\/\/[^"]+"[^>]*>/g),
      ];
      expect(external.length).toBeGreaterThan(0);
      for (const [tag] of external) {
        expect(tag).toContain('target="_blank"');
        expect(tag).toContain('rel="noopener noreferrer"');
      }
    }
  });
});

describe("C02 migration diff", () => {
  test("OpenRouter: real config diff, three language tabs, copyable After, live region", () => {
    const html = render("openrouter-alternative", stateOf(FRESH));
    const text = plain(html);
    expect(text).toContain("See what changes in 3 seconds");
    expect([...html.matchAll(/role="tab"/g)]).toHaveLength(3);
    expect(text).toContain("Node / TS");
    expect(text).toContain("Python");
    expect(text).toContain("cURL");
    expect(text).toContain("https://openrouter.ai/api/v1");
    expect(text).toContain(`${env.apiUrl}/v1`);
    expect(text).toContain("OPENROUTER_MODEL_ID");
    expect(text).toContain("Copy After");
    expect(html).toMatch(/role="status" aria-live="polite"/);
    expect(text).toContain("Chat Completions only");
    // The card title is about reading speed. Nothing promises a duration.
    expect(text).not.toMatch(/migrate in \d|in (seconds|minutes)\b/i);
  });

  test("fal.ai and Replicate: a workflow diff with no copy button and no URL swap", () => {
    for (const slug of [
      "fal-ai-alternative",
      "replicate-alternative",
    ] as const) {
      const html = render(slug, stateOf(FRESH));
      const text = plain(html);
      expect(text).toContain("Provider SDK");
      expect(text).toContain("submit");
      expect(text).toContain("handle actual response");
      expect(text).toContain("save output");
      expect(text).toContain("Field mapping checklist");
      expect(text).toContain("Roll back");
      expect(html).not.toContain('role="tab"');
      expect(text).not.toContain("Copy After");
      expect(text).not.toContain("baseURL");
    }
    expect(
      plain(render("fal-ai-alternative", stateOf(FRESH), "zh-CN")),
    ).toContain("3 秒看懂切换");
  });
});

describe("C04 architecture diagram", () => {
  test("1200x480 inline SVG with title, desc, localized labels and the legend", () => {
    for (const page of ALL) {
      const { architecture } = page.content;
      expect(page.html).toContain('viewBox="0 0 1200 480"');
      expect(page.html).toContain(`<title>${architecture.svgTitle}</title>`);
      expect(page.html).toMatch(/<desc>[^<]{40,}<\/desc>/);
      for (const node of architecture.nodes)
        expect(plain(page.html)).toContain(node.label);
      expect(page.html).toContain('data-edge="verified"');
      expect(page.html).toContain('data-edge="pending"');
      expect(page.html).toMatch(/stroke-dasharray="9 7"/);
    }
    expect(plain(ALL[0].html)).toContain("Solid line = Verified path");
    expect(plain(ALL[0].html)).toContain(
      "Dashed line = Pending or model-dependent path",
    );
    expect(plain(ALL[1].html)).toContain("实线 = 已验证路径");
    expect(plain(ALL[1].html)).toContain("虚线 = 待验证或因模型而异的路径");
  });

  test("evidence strip: endpoint, protocol, boundary, tested scope, data terms", () => {
    const text = plain(ALL[0].html);
    for (const label of [
      "Endpoint",
      "Protocol",
      "Conversion boundary",
      "Tested scope",
      "Data terms",
    ])
      expect(text).toContain(label);
    expect(text).toContain(`${env.apiUrl}/v1/chat/completions`);
    expect(ALL[0].html).toContain('href="/en/privacy"');
    expect(text).toContain("View larger");
  });
});

describe("C05 live price comparison", () => {
  test("a fresh verified list price draws two same-unit bars and an honest headline", () => {
    const html = render("openrouter-alternative", stateOf(FRESH));
    const text = plain(html);
    // Default workload 1M in + 0.25M out: Wanmo 2 + 2 = $4, list 4 + 4 = $8.
    expect(text).toContain("$2.00 / $8.00");
    expect(text).toContain("$4.00 / $16.00");
    expect(html).toContain('data-headline="lower"');
    expect(text).toContain(
      `${env.appName} is 50% lower than Vendor list price for this workload`,
    );
    const bars = [
      ...html.matchAll(/data-bar="([^"]+)"[^>]*style="width:([\d.]+)%"/g),
    ];
    expect(bars.map((bar) => [bar[1], Number(bar[2])])).toEqual([
      ["wanmo", 50],
      ["official", 100],
    ]);
    expect(html).toContain('href="https://vendor.test/pricing"');
    expect(text).toContain("Checked 2026-11-29");
  });

  test("the competitor column is a dated link to the official page, never a number", () => {
    for (const page of ALL) {
      const text = plain(page.html);
      expect(text).toContain(
        page.locale === "en"
          ? "Check official pricing page"
          : "前往官方定价页核对",
      );
      expect(text).toContain(page.locale === "en" ? "Unavailable" : "未提供");
    }
    const text = plain(ALL[0].html);
    expect(text).toContain("Per-model rates not yet verified line by line");
    expect(text).toContain("No verified price for this line");
  });

  test("Wanmo more expensive is said as 'higher'", () => {
    const html = render(
      "openrouter-alternative",
      stateOf(catalogOf(textModel({}, official({ input: 1, output: 4 })))),
    );
    expect(html).toContain('data-headline="higher"');
    expect(plain(html)).toContain(
      `${env.appName} is 100% higher than Vendor list price for this workload`,
    );
  });

  const noConclusion = (html: string) => {
    expect(html).not.toContain("data-headline");
    expect(html).not.toContain("data-bar");
    expect(plain(html)).not.toMatch(/% (lower|higher)/);
  };

  test("no second comparable price: table and explanation, no bars, no winner", () => {
    const html = render(
      "openrouter-alternative",
      stateOf(catalogOf(textModel())),
    );
    noConclusion(html);
    expect(plain(html)).toContain(
      "Fewer than two comparable prices, so no bars are drawn.",
    );
    expect(plain(html)).toContain("$2.00 / $8.00");
  });

  test("a list price checked more than 7 days ago is stale: shown, not compared", () => {
    const html = render(
      "openrouter-alternative",
      stateOf(
        catalogOf(
          textModel(
            {},
            official({ input: 4, output: 16 }, "2026-11-01T00:00:00Z"),
          ),
        ),
      ),
    );
    noConclusion(html);
    const text = plain(html);
    expect(text).toContain("Stale");
    expect(text).toContain("Checked 2026-11-01");
    expect(text).toContain("It is history, not a comparison.");
  });

  test("a snapshot older than 24 h withdraws the Wanmo number and the conclusion", () => {
    const html = render(
      "openrouter-alternative",
      stateOf(FRESH, RENDERED_AT - 2 * DAY),
    );
    noConclusion(html);
    expect(plain(html)).toContain(
      "Snapshot older than 24 h. Numbers withdrawn.",
    );
  });

  test("no catalog on the server: a loading state, no price, no conclusion", () => {
    const html = render("openrouter-alternative", stateOf());
    noConclusion(html);
    const text = plain(html);
    expect(text).toContain("Reading the catalog.");
    expect(html).toContain('aria-busy="true"');
    // The rest of the page still renders in full.
    expect(html).toContain('id="faq"');
    expect([...html.matchAll(/<details/g)].length).toBeGreaterThanOrEqual(6);
  });

  test("an empty catalog says no comparable quote, not a zero", () => {
    const html = render("openrouter-alternative", stateOf(catalogOf()));
    noConclusion(html);
    expect(plain(html)).toContain(
      "The current catalog has no comparable quote.",
    );
    expect(plain(html)).not.toContain("$0.00");
  });

  test("both timestamps and the cache bound are shown, without claiming real time", () => {
    const text = plain(ALL[0].html);
    expect(text).toContain("Catalog price updated 2026-11-20");
    expect(text).toContain("This read 2026-11-30 11:59 UTC");
    expect(text).toContain("Cache: up to ~6 min delay");
    expect(text).toContain("Refresh");
    expect(text).not.toMatch(/real.time|live to the second|实时到秒/i);
    expect(plain(ALL[1].html)).toContain("缓存：最长约 6 分钟延迟");
  });

  test("media page: a per-image model compares per image, in its own unit", () => {
    const html = render("fal-ai-alternative", stateOf(FRESH));
    const text = plain(html);
    expect(text).toContain("USD / image");
    expect(text).toContain("$0.03");
    expect(text).toContain("$0.04");
    expect(html).toContain('data-headline="lower"');
    expect(text).toContain("25% lower");
    expect(text).not.toContain("USD / 1M tokens");
    expect(html).toContain('aria-pressed="true"');
  });
});

describe("catalog rows", () => {
  test("text rows carry the catalog's own verified list price and dates", () => {
    const [row] = buildWanmoCatalogRows(FRESH.models, "text", RENDERED_AT);
    expect(row).toMatchObject({
      modelId: "gpt-6",
      quote: {
        unit: "usd_per_million_tokens",
        currency: "USD",
        rates: { input: 2, output: 8 },
      },
      priceUpdatedAt: "2026-11-20",
      official: {
        quote: { rates: { input: 4, output: 16 } },
        sourceUrl: "https://vendor.test/pricing",
        checkedAt: "2026-11-29",
      },
    });
  });

  test("an unknown price is null, never zero", () => {
    const row = buildWanmoCatalogRow(
      model({ model_name: "mystery", input_price: 0, output_price: 0 }),
      RENDERED_AT,
    );
    expect(row.quote).toBeNull();
    expect(row.official).toBeNull();
  });

  test("an offer past its end date is not compared", () => {
    const row = buildWanmoCatalogRow(
      textModel({
        public_price: {
          tier: "temp",
          ratio: 0.5,
          unit: "usd_per_million_tokens",
          rates: { input: 1, output: 4 },
          ends_at: "2026-11-01T00:00:00Z",
        } as GalleryModel["public_price"],
      }),
      RENDERED_AT,
    );
    expect(row.quote).toBeNull();
  });

  test("a fixed video price is shown as the model page shows it, never multiplied", () => {
    const row = buildWanmoCatalogRow(VIDEO, RENDERED_AT);
    expect(row.modality).toBe("video");
    expect(row.quote).toBeNull();
    expect(row.listedPrice).toBe("$0.10/s");
  });

  test("selection: one modality, verified list price first, at most three text models", () => {
    const many = [
      textModel({ model_name: "a-plain", vendor: "OpenAI" }),
      textModel(
        { model_name: "b-listed", vendor: "Anthropic" },
        official({ input: 4, output: 16 }),
      ),
      textModel({ model_name: "c-plain", vendor: "Google" }),
      textModel({ model_name: "d-plain", vendor: "Meta" }),
      textModel({ model_name: "e-free", is_free: true }),
      textModel({ model_name: "f-offline", online: false }),
      IMAGE,
    ];
    const picked = selectAlternativeModels(many, "text").map(
      (entry) => entry.model_name,
    );
    expect(picked).toHaveLength(3);
    expect(picked[0]).toBe("b-listed");
    expect(picked).not.toContain("e-free");
    expect(picked).not.toContain("f-offline");
    expect(
      selectAlternativeModels(many, "image").map((entry) => entry.model_name),
    ).toEqual(["doubao-seedream-5-5"]);
    expect(selectAlternativeModels(null, "text")).toEqual([]);
  });
});

describe("C06, C08, C09 matrices", () => {
  test("provider matrix: four providers, six dimensions, status in words", () => {
    const html = ALL[0].html;
    const text = plain(html);
    for (const header of [
      "Workload",
      "Billing model",
      "Protocol",
      "Custom deployment",
      "Limits",
      "Official source",
    ])
      expect(text).toContain(header);
    for (const status of ["Verified", "Unsupported", "Not verified"])
      expect(text).toContain(status);
    for (const name of [
      env.appName,
      "OpenRouter",
      "Anthropic API",
      "Replicate",
    ])
      expect(text).toContain(name);
    expect(html).toContain('href="https://openrouter.ai/pricing"');
    expect(html).toContain(
      'href="https://platform.claude.com/docs/en/about-claude/pricing"',
    );
    expect(html).toContain('href="https://replicate.com/pricing"');
    expect(text).not.toMatch(/overall score|total score|总分/i);
    const zh = plain(ALL[1].html);
    for (const status of ["已核实", "不支持", "未核实"])
      expect(zh).toContain(status);
  });

  test("strength cards label their mockups as illustrative and redacted", () => {
    expect(plain(ALL[0].html)).toContain("Illustrative format, redacted");
    expect(plain(ALL[1].html)).toContain("示意格式，已脱敏");
    expect([
      ...ALL[0].html.matchAll(/Illustrative format, redacted/g),
    ]).toHaveLength(3);
  });

  test("team matrix: four teams, each with a fit and a keep condition", () => {
    for (const page of ALL) {
      const text = plain(page.html);
      for (const row of page.content.teams.rows) {
        expect(text).toContain(row.team);
        expect(text).toContain(row.fit);
        expect(text).toContain(row.keep);
      }
    }
    expect(plain(ALL[0].html)).toContain("Keep current setup when");
  });
});

describe("C10 FAQ and JSON-LD", () => {
  test("every answer is in the server HTML, in native details, matching the graph 1:1", () => {
    for (const page of ALL) {
      const visible = [
        ...page.html.matchAll(
          /<details[^>]*>.*?<summary[^>]*>(.*?)<\/summary>.*?<p data-faq-answer[^>]*>(.*?)<\/p>.*?<\/details>/g,
        ),
      ].map((match) => ({
        question: plain(match[1]).replace(/^\d\d /, ""),
        answer: plain(match[2]),
      }));
      const graph = buildAlternativeGraph({
        locale: page.locale,
        path: `/${page.locale}/alternatives/${page.slug}`,
        homePath: `/${page.locale}`,
        homeName: "Home",
        name: page.content.breadcrumb,
        softwareDescription: "x",
        faq: page.content.faq,
      });
      const marked = (
        graph["@graph"][0].mainEntity as {
          name: string;
          acceptedAnswer: { text: string };
        }[]
      ).map((entry) => ({
        question: entry.name,
        answer: entry.acceptedAnswer.text,
      }));
      expect(visible.length).toBeGreaterThanOrEqual(6);
      expect(visible.length).toBeLessThanOrEqual(8);
      expect(visible).toEqual(marked);
    }
  });

  test("footer CTA: test one model first, three product links, method and disclosure", () => {
    const text = plain(ALL[0].html);
    expect(text).toContain("Test one model first");
    expect(text).toContain("Methodology");
    expect(text).toContain("Competitor prices: official pages only");
    expect(text).toContain("No partnership with the services named.");
    expect(plain(ALL[1].html)).toContain("先验证一个模型");
    expect(text).not.toMatch(
      /free credit|\$\d+ free|trusted by|customers love/i,
    );
  });
});

describe("metadata", () => {
  const metadataFor = (slug: AlternativeSlug, locale: Locale) => {
    const content = ALTERNATIVE_PAGES[slug].content(altLocale(locale));
    return getPageMetadata({
      locale,
      href: { pathname: "/alternatives/[slug]", params: { slug } },
      title: alternativeTitle(content),
      description: content.description,
      keywords: content.breadcrumb,
      locales: BILINGUAL_SEO_LOCALES,
      robots: isBilingualSeoLocale(locale),
    });
  };

  test("self canonical on the real origin, mutual en / zh-CN hreflang, x-default", () => {
    for (const slug of ALTERNATIVE_SLUGS)
      for (const locale of ["en", "zh-CN"] as const) {
        const metadata = metadataFor(slug, locale);
        expect(metadata.alternates?.canonical).toBe(
          `/${locale}/alternatives/${slug}`,
        );
        expect(metadata.alternates?.languages).toEqual({
          en: `/en/alternatives/${slug}`,
          "zh-CN": `/zh-CN/alternatives/${slug}`,
          "x-default": `/en/alternatives/${slug}`,
        });
        expect(String(metadata.metadataBase)).toBe(`${env.siteOrigin}/`);
        expect(String(metadata.metadataBase)).not.toContain("example");
        expect(metadata.robots).toMatchObject({ index: true, follow: true });
      }
  });

  test("the other sixteen locales serve the English page as noindex", () => {
    const metadata = metadataFor("openrouter-alternative", "de");
    expect(metadata.robots).toMatchObject({ index: false, follow: true });
    expect(Object.keys(metadata.alternates?.languages ?? {})).toEqual([
      "en",
      "zh-CN",
      "x-default",
    ]);
    expect(plain(render("openrouter-alternative", stateOf(FRESH)))).toContain(
      ALTERNATIVE_PAGES["openrouter-alternative"].content("en").h1,
    );
  });

  test("each page has a dated registry entry for sitemap lastmod", () => {
    for (const slug of ALTERNATIVE_SLUGS)
      expect(getSeoTimestamps(`page/alternatives/${slug}`)).toEqual({
        published: "2026-11-30",
        modified: "2026-11-30",
      });
  });
});

describe("analytics dictionary", () => {
  test("four comparison events, non-personal properties only", () => {
    const allowed = [
      "page_slug",
      "locale",
      "component",
      "model_id",
      "target_route",
    ];
    for (const name of [
      "comparison_view",
      "price_compare_change",
      "migration_copy",
      "integration_click",
    ] as const)
      for (const key of Object.keys(ANALYTICS_EVENTS[name].properties))
        expect(allowed).toContain(key);
  });

  test("valid props pass, anything typed or off-list is dropped", () => {
    expect(
      sanitizeEventProps("integration_click", {
        page_slug: "fal-ai-alternative",
        locale: "zh-CN",
        component: "footer_cta",
        target_route: "/pricing",
      }),
    ).toEqual({
      page_slug: "fal-ai-alternative",
      locale: "zh-CN",
      component: "footer_cta",
      target_route: "/pricing",
    });
    expect(
      sanitizeEventProps("price_compare_change", {
        page_slug: "openrouter-alternative",
        locale: "en",
        component: "pricing",
        model_id: "claude-sonnet-4-6",
        prompt: "hello",
        api_key: "sk-123",
      }),
    ).toEqual({
      page_slug: "openrouter-alternative",
      locale: "en",
      component: "pricing",
      model_id: "claude-sonnet-4-6",
    });
    expect(
      sanitizeEventProps("price_compare_change", {
        page_slug: "some-other-page",
        locale: "en",
        component: "pricing",
        model_id: "my secret prompt text",
      }),
    ).toEqual({ locale: "en", component: "pricing" });
    expect(
      sanitizeEventProps("integration_click", {
        page_slug: "replicate-alternative",
        locale: "en",
        component: "teams",
        target_route: "/ai-video",
      }),
    ).toEqual({
      page_slug: "replicate-alternative",
      locale: "en",
      component: "teams",
    });
  });
});

describe("design charter (source)", () => {
  const HERE = import.meta.dir;
  const sources = readdirSync(HERE)
    .filter((file) => file.endsWith(".tsx") && !file.includes(".test."))
    .map((file) => [file, readFileSync(join(HERE, file), "utf8")] as const);

  test("no arbitrary or micro font size, no uppercase labels, no wide tracking, no pseudo-HUD", () => {
    expect(sources.length).toBeGreaterThanOrEqual(14);
    for (const [file, source] of sources) {
      const hit = (pattern: RegExp) => [file, source.match(pattern)?.[0]];
      expect(hit(/text-\[[0-9.]+(px|rem)\]/)).toEqual([file, undefined]);
      expect(hit(/(^|[ "])uppercase([ "]|$)/m)).toEqual([file, undefined]);
      expect(hit(/tracking-\[0\.(0[6-9]|[1-9][0-9]*)em\]/)).toEqual([
        file,
        undefined,
      ]);
      expect(hit(/matrix-(hud-card|term-bar|kicker|badge|pulse)/)).toEqual([
        file,
        undefined,
      ]);
      expect(hit(/NODE \/\/ |\/\/ TELEMETRY|'\/\/ /)).toEqual([
        file,
        undefined,
      ]);
      expect(hit(/rounded-(sm|md|lg|xl|2xl|full)/)).toEqual([file, undefined]);
    }
  });

  test("no Suspense, no browser origin, no hand-typed price", () => {
    for (const [file, source] of sources) {
      expect([file, /<Suspense|window\.location/.test(source)]).toEqual([
        file,
        false,
      ]);
      // A dollar figure in component source would be a typed price.
      expect([file, source.match(/\$\d+(\.\d+)?/)?.[0]]).toEqual([
        file,
        undefined,
      ]);
    }
  });
});
