import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { barNavigation } from "@/components/layout/nav/navigation";
import { pathnames, privateRoutes } from "@/i18n/routing";
import { env } from "@/lib/config/env";
import { queryKeys } from "@/lib/react-query/keys";
import { getSeoTimestamps } from "@/lib/seo/metadata";
import {
  STUDIO_DEMOS,
  type StudioLocale,
  type StudioMediaType,
} from "@/lib/studio/demo-manifest";
import { landingSnippets } from "@/lib/studio/landing-data";
import {
  buildStudioLandingSchemas,
  STUDIO_FAQ_COUNT,
  STUDIO_LANDING,
  studioCreateMetadata,
  studioLandingMetadata,
} from "@/lib/studio/seo";
import { type StudioCatalogModel } from "@/lib/studio/studio-params";
import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
  QueryClientProvider,
  type DehydratedState,
} from "@tanstack/react-query";
import { describe, expect, test } from "bun:test";
import { IntlMessageFormat } from "intl-messageformat";
import { createTranslator, NextIntlClientProvider } from "next-intl";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import en from "../../../../../public/i18n/en.json";
import zh from "../../../../../public/i18n/zh-CN.json";
import { studioFaqItems } from "./landing-copy";
import { StudioLanding } from "./studio-landing";
import { StudioWorkspace, type StudioPreset } from "./studio-workspace";

/*
 * Server render of /ai-image, /ai-video, /create and the model page panel
 * against a synthetic catalog. Every price below is test input, not a quote
 * from any provider.
 */

const HERE = import.meta.dir;
const ROOT = join(HERE, "../../../../..");
const I18N = join(ROOT, "public/i18n");
const LOCALES = readdirSync(I18N)
  .filter((file) => file.endsWith(".json"))
  .map((file) => file.replace(/\.json$/, ""));
const MESSAGES = { en, "zh-CN": zh } as const;

const model = (over: Partial<StudioCatalogModel>): StudioCatalogModel =>
  ({
    model_name: "x",
    vendor: "OpenAI",
    vendor_id: 1,
    type: "text",
    tags: [],
    release_ts: 1,
    is_free: false,
    online: true,
    input_price: 0,
    output_price: 0,
    fixed_price: 0,
    is_fixed_price: false,
    chat: false,
    supported_endpoint_types: [],
    ...over,
  }) as StudioCatalogModel;

const offer = (unit: string, rates: object) =>
  ({
    tier: "default",
    ratio: 1,
    unit,
    rates,
  }) as StudioCatalogModel["public_price"];

const GPT_IMAGE = model({
  model_name: "gpt-image-2",
  type: "image",
  release_ts: 50,
  is_fixed_price: true,
  fixed_price: 0.04,
  public_price: offer("usd_per_image", { fixed: 0.04 }),
  metadata: { releaseTs: 50, inputModalities: ["text", "image"] },
});
const GEMINI_TOKENS = model({
  model_name: "gemini-3-pro-image",
  vendor: "Google",
  type: "image",
  release_ts: 40,
  input_price: 2,
  output_price: 12,
  public_price: offer("usd_per_million_tokens", { input: 2, output: 12 }),
});
const UNPRICED_IMAGE = model({
  model_name: "gpt-image-1.5",
  type: "image",
  release_ts: 30,
  is_fixed_price: true,
});
const VEO_FAST = model({
  model_name: "veo-3.1-fast-generate-preview",
  vendor: "Google",
  type: "video",
  release_ts: 60,
  is_fixed_price: true,
  fixed_price: 0.4,
  public_price: offer("usd_per_call", { fixed: 0.4 }),
  metadata: { releaseTs: 60, inputModalities: ["text", "image"] },
});
// Text input only: the image-to-video turntable preset cannot run as is.
const VEO_TEXT_ONLY = model({
  model_name: "veo-3.0-fast-generate-001",
  vendor: "Google",
  type: "video",
  release_ts: 20,
  is_fixed_price: true,
  fixed_price: 0.15,
  public_price: offer("usd_per_call", { fixed: 0.15 }),
  metadata: { releaseTs: 20, inputModalities: ["text"] },
});
const TEXT = model({ model_name: "gpt-6", input_price: 1, output_price: 2 });

const CATALOG = {
  counts: { models: 6, free: 0, paid: 6, vendors: 2 },
  vendors: [],
  models: [
    GPT_IMAGE,
    GEMINI_TOKENS,
    UNPRICED_IMAGE,
    VEO_FAST,
    VEO_TEXT_ONLY,
    TEXT,
  ],
};

function stateOf(catalog?: unknown): DehydratedState {
  const server = new QueryClient();
  if (catalog) server.setQueryData(queryKeys.pricingCatalog(), catalog);
  return dehydrate(server);
}

function render(node: ReactNode, state: DehydratedState, locale: StudioLocale) {
  return renderToString(
    <NextIntlClientProvider
      locale={locale}
      messages={MESSAGES[locale]}
      timeZone="UTC"
    >
      <QueryClientProvider client={new QueryClient()}>
        <AppRouterContext.Provider
          value={{
            back() {},
            forward() {},
            refresh() {},
            hmrRefresh() {},
            push() {},
            replace() {},
            prefetch: async () => {},
          }}
        >
          <NuqsTestingAdapter>
            <HydrationBoundary state={state}>{node}</HydrationBoundary>
          </NuqsTestingAdapter>
        </AppRouterContext.Provider>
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
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();

const hrefsOf = (html: string) =>
  [...html.matchAll(/href="([^"]*)"/g)].map((match) =>
    match[1].replace(/&amp;/g, "&"),
  );

const SITE = "https://staging.example.com";

function landing(
  mediaType: StudioMediaType,
  locale: StudioLocale,
  catalog: unknown = CATALOG,
) {
  const { endpoint, snippets } = landingSnippets({
    mediaType,
    locale,
    siteOrigin: SITE,
  });
  return render(
    <StudioLanding
      mediaType={mediaType}
      locale={locale}
      snippets={snippets}
      endpoint={endpoint}
    />,
    stateOf(catalog),
    locale,
  );
}

const PAGES = (["image", "video"] as const).flatMap((mediaType) =>
  (["en", "zh-CN"] as const).map((locale) => ({
    mediaType,
    locale,
    html: landing(mediaType, locale),
  })),
);

// ---------------------------------------------------------------------------

type Tree = { [key: string]: Tree | string };
function leaves(node: Tree, prefix = ""): [string, string][] {
  return Object.entries(node).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === "string" ? [[path, value]] : leaves(value, path);
  });
}
const SCOPED = [
  "NAV.STUDIO",
  "NAV.AI_IMAGE",
  "NAV.AI_VIDEO",
  "FOOTER.AI_IMAGE",
  "FOOTER.AI_VIDEO",
];
const scoped = (locale: string) =>
  new Map(
    leaves(
      JSON.parse(readFileSync(join(I18N, `${locale}.json`), "utf8")),
    ).filter(([key]) => key.startsWith("STUDIO.") || SCOPED.includes(key)),
  );

const ICU_VALUES = {
  appName: "Wanmo",
  apiUrl: "https://api.wanmo.ai",
  model: "gpt-image-2",
  title: "t",
  input: "$1.00",
  output: "$2.00",
  field: "Mode",
  from: "a",
  to: "b",
  total: "$0.04",
  n: 1,
  seconds: 3,
  price: "$0.80",
};

describe("studio copy: 18 locales", () => {
  const reference = scoped("en");

  test("there are 18 locales and the namespace is not empty", () => {
    expect(LOCALES).toHaveLength(18);
    expect(reference.size).toBeGreaterThan(140);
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

  test("headings are direct and the create subtitle describes the action", () => {
    expect(zh.STUDIO.CREATE.H1).toBe("创作");
    expect(zh.STUDIO.AI_IMAGE.H1).toBe("图像生成 API");
    expect(zh.STUDIO.AI_VIDEO.H1).toBe("视频生成 API");
    expect(en.STUDIO.AI_VIDEO.FAQ.A5).toStartWith("Yes.");
  });

  test("the fixed banner and settlement lines are the spec's", () => {
    expect(reference.get("STUDIO.CREATE.PRESET_BANNER")).toBe(
      "Loaded demo preset — review and confirm to generate",
    );
    expect(scoped("zh-CN").get("STUDIO.CREATE.PRESET_BANNER")).toBe(
      "已带入示例配置，确认后生成",
    );
    expect(scoped("zh-CN").get("STUDIO.CREATE.SETTLE_NOTE")).toBe(
      "失败不扣费 · 预留后按实结算",
    );
    expect(scoped("zh-CN").get("STUDIO.COMMON.PRICE_UNKNOWN")).toBe(
      "按实际结算",
    );
    expect(reference.get("STUDIO.COMMON.PRICE_UNKNOWN")).toBe(
      "Calculated at billing",
    );
  });

  test("no price and no charter cliche in the copy", () => {
    const zhBan =
      /完美适配|赋能|一站式|无缝|极致|全方位|革命性|颠覆|重新定义|口头承诺|零错误|助力|打造|全链路|生产级|企业级|轻松|只需/;
    const enBan =
      /seamless|empower|unlock|supercharge|cutting-edge|next-gen|revolution|effortless|world-class|game.chang|leverage|elevate|robust/i;
    for (const [key, message] of reference) {
      expect(message).not.toMatch(enBan);
      expect(`${key}: ${message}`).not.toMatch(/[$¥]\s?\d/);
    }
    for (const [key, message] of scoped("zh-CN")) {
      expect(message).not.toMatch(zhBan);
      expect(`${key}: ${message}`).not.toMatch(/[$¥]\s?\d/);
    }
  });
});

describe("model landing pages", () => {
  test("image and video use model names, one trial entry, and no scene covers or fake composer", () => {
    for (const { html, mediaType } of PAGES) {
      expect(html.match(/<h1/g)).toHaveLength(1);
      expect(html).toContain(
        mediaType === "image" ? GPT_IMAGE.model_name : VEO_FAST.model_name,
      );
      expect(html).not.toContain("<textarea");
      expect(html).not.toContain("<select");
      expect(html).not.toContain("/images/models/");
      expect(html).not.toContain('id="models"');
      expect(html).toContain("/create?tab=" + mediaType);
    }
  });
  test("FAQ content matches structured-data input", () => {
    for (const { html, mediaType, locale } of PAGES) {
      const translator = createTranslator({
        locale,
        messages: MESSAGES[locale],
      });
      for (const item of studioFaqItems(translator, mediaType))
        expect(plain(html)).toContain(item.question);
    }
  });
});

function workspace(
  preset: StudioPreset,
  locale: StudioLocale = "en",
  catalog: unknown = CATALOG,
) {
  return render(
    <StudioWorkspace
      locale={locale}
      preset={preset}
      apiUrl={env.apiUrl}
      siteOrigin={SITE}
      keyVar="WANMO_API_KEY"
    />,
    stateOf(catalog),
    locale,
  );
}
const selected = (html: string) =>
  /data-testid="model-selector-trigger" data-model="([^"]*)"/.exec(html)?.[1];

describe("/create (server render)", () => {
  test("a blank workspace: both tabs, a live model, guest submit", () => {
    const html = workspace({ kind: "none" });
    const text = plain(html);
    expect([...html.matchAll(/<h1/g)]).toHaveLength(1);
    expect(text).toContain("Image");
    expect(text).toContain("Video");
    expect(selected(html)).toBe("gpt-image-2");
    expect(text).toContain("Log in to generate");
    expect(text).toContain("Your draft stays in this tab");
    expect(html).not.toContain('role="status"');
    expect(text).toContain("Your result appears here.");
  });

  test("a template preset fills the form and waits for a confirmation", () => {
    const entry = STUDIO_DEMOS[0];
    const html = workspace({
      kind: "template",
      templateId: entry.id,
      stale: false,
    });
    const text = plain(html);
    expect(text).toContain(
      "Loaded demo preset — review and confirm to generate",
    );
    expect(html).toContain('aria-label="Dismiss"');
    expect(selected(html)).toBe(entry.modelId);
    expect(text).toContain(entry.prompt.en);
    // Nothing ran: no pending state, no result, no API card.
    expect(text).not.toContain("Generating");
    expect(html).toContain('aria-busy="false"');
    expect(text).toContain("Your result appears here.");
    expect(html.split('aria-labelledby="').at(-1)).not.toContain("<img");
    const zhHtml = workspace(
      { kind: "template", templateId: entry.id, stale: false },
      "zh-CN",
    );
    expect(plain(zhHtml)).toContain("已带入示例配置，确认后生成");
    expect(plain(zhHtml)).toContain(entry.prompt["zh-CN"]);
    expect(plain(zhHtml)).toContain("失败不扣费 · 预留后按实结算");
  });

  test("a stale link says the preset changed", () => {
    const text = plain(
      workspace({
        kind: "template",
        templateId: STUDIO_DEMOS[0].id,
        stale: true,
      }),
    );
    expect(text).toContain("This preset changed after the link was made.");
  });

  test("a model link selects the model and its own kind", () => {
    const html = workspace({
      kind: "model",
      modelId: "veo-3.1-fast-generate-preview",
    });
    const text = plain(html);
    expect(text).toContain(
      "Loaded veo-3.1-fast-generate-preview — review and confirm to generate",
    );
    expect(selected(html)).toBe("veo-3.1-fast-generate-preview");
    expect(text).toContain("Text to video");
    expect(text).toContain("Image to video");
    expect(text).toContain("Duration");
  });

  test("an invalid preset link opens a blank form and says so", () => {
    const html = workspace({ kind: "invalid" });
    expect(plain(html)).toContain(
      "That preset link is not valid. The form starts blank.",
    );
    expect(selected(html)).toBe("gpt-image-2");
  });

  test("a model the catalog does not list is named, not replaced quietly", () => {
    const html = workspace({ kind: "model", modelId: "gone-image-model" });
    expect(plain(html)).toContain(
      "gone-image-model is not in the catalog right now. Pick another model.",
    );
    expect(html).toContain('data-cost="unknown"');
    expect(plain(html)).toContain("Calculated at billing");
  });

  test("a preset its model cannot take is reported, not silently changed", () => {
    // vid-ecom-turntable is image-to-video on a model that, in this
    // catalog, takes text only.
    const html = workspace({
      kind: "template",
      templateId: "vid-ecom-turntable",
      stale: false,
    });
    const text = plain(html);
    expect(text).toContain("Adjusted for veo-3.0-fast-generate-001");
    expect(text).toContain("Mode: Image to video → Text to video");
    expect(html.match(/role="status"/g)).toHaveLength(2);
  });

  test("the cost next to the button is the live price, in its own unit", () => {
    const image = workspace({ kind: "model", modelId: "gpt-image-2" });
    expect(image).toContain('data-cost="fixed"');
    expect(plain(image)).toContain("≈ $0.04");
    expect(plain(image)).toContain("$0.04 / image");

    const tokens = plain(
      workspace({ kind: "model", modelId: "gemini-3-pro-image" }),
    );
    expect(tokens).toContain("$2.00 in / $12.00 out / 1M tokens");
    expect(tokens).toContain("Token usage is known after the run");
    expect(tokens).not.toContain("≈");

    const video = plain(
      workspace({ kind: "model", modelId: "veo-3.1-fast-generate-preview" }),
    );
    expect(video).toContain("$0.40 / second");
    expect(video).toContain(
      "Listed unit price. The total is settled at billing.",
    );
    expect(video).toContain("8 seconds ≈ $3.20");
  });

  test("an unknown price is words, never $0", () => {
    for (const html of [
      workspace({ kind: "model", modelId: "gpt-image-1.5" }),
      workspace({ kind: "none" }, "en", null),
    ]) {
      const text = plain(html);
      expect(text).not.toMatch(/\$0(\.0+)?(\s|$)/);
      expect(text).toMatch(/Calculated at billing|Reading price/);
      expect(text).toContain(
        "Failed runs are not charged · reserved first, settled at actual usage",
      );
    }
  });

  test("the request preview never leaves the page", () => {
    const entry = STUDIO_DEMOS[0];
    const html = workspace({
      kind: "template",
      templateId: entry.id,
      stale: false,
    });
    for (const href of hrefsOf(html))
      expect(href).not.toContain(
        encodeURIComponent(entry.prompt.en.slice(0, 12)),
      );
    expect(plain(html)).toContain('"size": "1024x1024"');
    expect(plain(html)).toContain("It is never put in a link.");
  });
});

// ---------------------------------------------------------------------------

describe("model details", () => {
  test("reuses the public card and removes duplicate forms and internal prices", () => {
    const source = readFileSync(
      join(ROOT, "src/components/pages/navbar/models/detail/model-detail.tsx"),
      "utf8",
    );
    expect(source).toContain('<ModelCard model={m} heading="h1" />');
    expect(source).not.toContain("<GroupPricingSection");
    expect(source).not.toContain("<ModelQuickGeneratePanel");
    expect(source).not.toContain("<TryInChatButton");
  });
});

describe("SEO: metadata, JSON-LD, registry", () => {
  const text = (locale: StudioLocale, mediaType: StudioMediaType) => {
    const copy =
      MESSAGES[locale].STUDIO[mediaType === "image" ? "AI_IMAGE" : "AI_VIDEO"];
    const fill = (message: string) =>
      String(new IntlMessageFormat(message, locale).format(ICU_VALUES));
    return {
      title: fill(copy.META.TITLE),
      description: fill(copy.META.DESCRIPTION),
      keywords: fill(copy.META.KEYWORDS),
    };
  };

  test("/ai-image and /ai-video: indexed in en and zh-CN, self canonical, mutual hreflang", () => {
    for (const mediaType of ["image", "video"] as const) {
      const slug = STUDIO_LANDING[mediaType].href;
      for (const locale of ["en", "zh-CN"] as const) {
        const metadata = studioLandingMetadata(
          mediaType,
          locale,
          text(locale, mediaType),
        );
        expect(metadata.robots).toMatchObject({ index: true, follow: true });
        expect(metadata.alternates?.canonical).toBe(`/${locale}${slug}`);
        expect(metadata.alternates?.languages).toEqual({
          en: `/en${slug}`,
          "zh-CN": `/zh-CN${slug}`,
          "x-default": `/en${slug}`,
        });
        expect(String(metadata.title)).toContain(
          locale === "en"
            ? mediaType === "image"
              ? "AI Image Generator API"
              : "AI Video Generator API"
            : mediaType === "image"
              ? "AI 图像生成 API"
              : "AI 视频生成 API",
        );
      }
      const german = studioLandingMetadata(
        mediaType,
        "de",
        text("en", mediaType),
      );
      expect(german.robots).toMatchObject({ index: false, follow: true });
      expect(german.alternates?.canonical).toBe(`/de${slug}`);
      expect(Object.keys(german.alternates?.languages ?? {})).toEqual([
        "en",
        "zh-CN",
        "x-default",
      ]);
    }
  });

  test("/create is noindex, nofollow in every locale, with no hreflang", () => {
    for (const locale of ["en", "zh-CN", "de", "ja"] as const) {
      const metadata = studioCreateMetadata(locale, {
        title: "Studio",
        description: "d",
        keywords: "k",
      });
      expect(metadata.robots).toEqual({
        index: false,
        follow: false,
        nocache: true,
        googleBot: { index: false, follow: false },
      });
      expect(metadata.alternates?.canonical).toBe(`/${locale}/create`);
      expect(metadata.alternates?.languages).toBeUndefined();
    }
  });

  test("routes: the three new ones are registered, /image is intact", () => {
    expect(pathnames["/ai-image"]).toBe("/ai-image");
    expect(pathnames["/ai-video"]).toBe("/ai-video");
    expect(pathnames["/create"]).toBe("/create");
    const noindex: readonly string[] = privateRoutes.noindex;
    expect(noindex).toContain("/create");
    expect(noindex).not.toContain("/ai-image");
    expect(noindex).not.toContain("/ai-video");
    // Crawlable, so the noindex can be read: never a robots Disallow.
    expect(
      (privateRoutes.static as readonly string[]).includes("/create"),
    ).toBe(false);
    expect(pathnames["/image"]["zh-CN"]).toBe("/image");
    expect(pathnames["/image/[id]"]["zh-CN"]).toBe("/image/[id]");
    for (const file of [
      "src/app/[locale]/(image)/image/page.tsx",
      "src/app/[locale]/(image)/image/[id]/page.tsx",
      "src/app/[locale]/(navbar)/ai-image/page.tsx",
      "src/app/[locale]/(navbar)/ai-video/page.tsx",
      "src/app/[locale]/(navbar)/create/page.tsx",
    ])
      expect(existsSync(join(ROOT, file))).toBe(true);
  });

  test("the registry dates both landing pages", () => {
    for (const slug of ["page/ai-image", "page/ai-video"] as const)
      expect(getSeoTimestamps(slug)).toEqual({
        published: "2026-11-30",
        modified: "2026-11-30",
      });
  });

  test("JSON-LD: WebPage, BreadcrumbList and FAQPage, valid and price-free", () => {
    for (const mediaType of ["image", "video"] as const)
      for (const locale of ["en", "zh-CN"] as const) {
        const t = createTranslator({ locale, messages: MESSAGES[locale] });
        const faq = studioFaqItems(t as never, mediaType);
        const path = `/${locale}${STUDIO_LANDING[mediaType].href}`;
        const copy = text(locale, mediaType);
        const schemas = buildStudioLandingSchemas({
          locale,
          path,
          homePath: `/${locale}`,
          homeName: MESSAGES[locale].NAV.HOME,
          name: "crumb",
          title: copy.title,
          description: copy.description,
          faq,
          datePublished: "2026-11-30",
          dateModified: "2026-11-30",
        });
        for (const schema of Object.values(schemas)) {
          const parsed = JSON.parse(JSON.stringify(schema));
          expect(parsed["@context"]).toBe("https://schema.org");
        }
        const url = `${env.siteOrigin}${path}`;
        expect(schemas.webPage["@type"]).toBe("WebPage");
        expect(schemas.webPage.url).toBe(url);
        expect(schemas.webPage.inLanguage).toBe(locale);
        expect(schemas.webPage.datePublished).toBe("2026-11-30");
        expect(schemas.breadcrumb["@type"]).toBe("BreadcrumbList");
        const crumbs = schemas.breadcrumb.itemListElement as {
          position: number;
          item: string;
        }[];
        expect(crumbs.map((crumb) => crumb.position)).toEqual([1, 2]);
        expect(crumbs[0].item).toBe(`${env.siteOrigin}/${locale}`);
        expect(crumbs[1].item).toBe(url);
        expect(schemas.faq["@type"]).toBe("FAQPage");
        const entities = schemas.faq.mainEntity as {
          "@type": string;
          name: string;
          acceptedAnswer: { "@type": string; text: string };
        }[];
        expect(entities).toHaveLength(STUDIO_FAQ_COUNT);
        entities.forEach((entity, index) => {
          expect(entity["@type"]).toBe("Question");
          expect(entity.name).toBe(faq[index].question);
          expect(entity.acceptedAnswer).toEqual({
            "@type": "Answer",
            text: faq[index].answer,
          });
        });
        expect(JSON.stringify(schemas)).not.toMatch(
          /Offer|"price"|Rating|Review|VideoObject|\$\d/,
        );
      }
  });
});

describe("navigation and footer", () => {
  test("five primary destinations, with SEO pages in the footer", () => {
    expect(barNavigation(false).map((item) => item.href)).toEqual([
      "/models",
      "/pricing",
      "/create",
      "/chat",
      "/docs/platform",
    ]);
  });

  test("the footer links both landing pages and not the workspace", () => {
    const source = readFileSync(
      join(ROOT, "src/components/layout/nav/footer.tsx"),
      "utf8",
    );
    expect(source).toContain(
      '{ href: "/ai-image", key: msg("FOOTER.AI_IMAGE") }',
    );
    expect(source).toContain(
      '{ href: "/ai-video", key: msg("FOOTER.AI_VIDEO") }',
    );
    expect(source).not.toContain('"/create"');
  });

  test("old image sessions redirect permanently to the workspace image tab", async () => {
    const config = (await import("../../../../../next.config")).default;
    const redirects = await config.redirects?.();
    expect(redirects).toContainEqual({
      source: "/image/:id?",
      destination: "/create?tab=image",
      statusCode: 301,
    });
    expect(redirects).toContainEqual({
      source: "/de/bild/:id?",
      destination: "/de/create?tab=image",
      statusCode: 301,
    });
  });
});

describe("design charter (source)", () => {
  const files = [
    ...readdirSync(HERE)
      .filter((file) => file.endsWith(".tsx") && !file.includes(".test."))
      .map((file) => join(HERE, file)),
  ];

  test("no micro text, pseudo-HUD, wide tracking, uppercase labels or chat variables", () => {
    expect(files.length).toBeGreaterThanOrEqual(8);
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      expect(source).not.toMatch(/text-\[[0-9.]+(px|rem)\]/);
      expect(source).not.toMatch(
        /matrix-(hud-card|term-bar|kicker|badge|pulse)/,
      );
      expect(source).not.toMatch(/NODE \/\/ |\/\/ TELEMETRY|'\/\/ /);
      expect(source).not.toMatch(/tracking-\[0\.(0[6-9]|[1-9][0-9]*)em\]/);
      expect(source).not.toMatch(/(^|[ "])uppercase([ "]|$)/m);
    }
  });

  test("the chat internals are untouched by the studio", () => {
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      expect(source).not.toMatch(/pages\/sidebar\/chat|lib\/ai\/chat/);
    }
  });
});
