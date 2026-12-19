import { MediaResult } from "./media-result";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { ModelQuickGeneratePanel } from "@/components/pages/navbar/models/detail/model-quick-generate-panel";
import { barNavigation, navigation } from "@/components/layout/nav/navigation";
import { pathnames, privateRoutes } from "@/i18n/routing";
import { env } from "@/lib/config/env";
import { queryKeys } from "@/lib/react-query/keys";
import { getSeoTimestamps } from "@/lib/seo/metadata";
import {
  demosFor,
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
import {
  defaultStudioParams,
  studioCapabilities,
  studioParamPills,
  type StudioCatalogModel,
} from "@/lib/studio/studio-params";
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
import { DemoGallery } from "./demo-gallery";
import { LivePrice } from "./studio-shared";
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
    <AppRouterContext.Provider
      value={{
        back() {},
        forward() {},
        refresh() {},
        hmrRefresh() {},
        push() {},
        replace() {},
        prefetch() {},
      }}
    >
      <NextIntlClientProvider
        locale={locale}
        messages={MESSAGES[locale]}
        timeZone="UTC"
      >
        <QueryClientProvider client={new QueryClient()}>
          <HydrationBoundary state={state}>{node}</HydrationBoundary>
        </QueryClientProvider>
      </NextIntlClientProvider>
    </AppRouterContext.Provider>,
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

  test("titles and H1s are built around the target phrases", () => {
    const zhCN = scoped("zh-CN");
    expect(reference.get("STUDIO.AI_IMAGE.H1")).toBe("AI Image Generator API");
    expect(reference.get("STUDIO.AI_VIDEO.H1")).toBe("AI Video Generator API");
    expect(reference.get("STUDIO.AI_IMAGE.META.TITLE")).toStartWith(
      "AI Image Generator API",
    );
    expect(reference.get("STUDIO.AI_VIDEO.META.TITLE")).toStartWith(
      "AI Video Generator API",
    );
    expect(zhCN.get("STUDIO.AI_IMAGE.H1")).toBe("AI 图像生成 API");
    expect(zhCN.get("STUDIO.AI_VIDEO.H1")).toBe("AI 视频生成 API");
    expect(zhCN.get("STUDIO.AI_IMAGE.META.TITLE")).toStartWith(
      "AI 图像生成 API",
    );
    expect(zhCN.get("STUDIO.AI_VIDEO.META.TITLE")).toStartWith(
      "AI 视频生成 API",
    );
    for (const key of [
      "STUDIO.AI_IMAGE.META.TITLE",
      "STUDIO.AI_VIDEO.META.TITLE",
    ])
      expect(
        String(
          new IntlMessageFormat(reference.get(key)!, "en").format(ICU_VALUES),
        ).length,
      ).toBeLessThanOrEqual(60);
  });

  test("the 16 untranslated locales carry the English page copy", () => {
    for (const locale of LOCALES) {
      if (locale === "en" || locale === "zh-CN") continue;
      expect(scoped(locale).get("STUDIO.AI_IMAGE.LEAD")).toBe(
        reference.get("STUDIO.AI_IMAGE.LEAD"),
      );
    }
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

describe("/ai-image and /ai-video (server render, both languages)", () => {
  test("one h1, the page's own, and the section order", () => {
    const anchors = [
      "overview",
      "demos",
      "billing",
      "api",
      "faq",
      "models",
    ].map((id) => `id="${id}"`);
    for (const page of PAGES) {
      const h1 = [...page.html.matchAll(/<h1[^>]*>(.*?)<\/h1>/g)];
      expect(h1).toHaveLength(1);
      const messages = MESSAGES[page.locale].STUDIO;
      expect(plain(h1[0][1])).toBe(
        page.mediaType === "image"
          ? messages.AI_IMAGE.H1
          : messages.AI_VIDEO.H1,
      );
      const positions = anchors.map((anchor) => page.html.indexOf(anchor));
      expect(positions.every((position) => position > 0)).toBe(true);
      expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    }
  });

  test("every demo's Recreate link is in the HTML: 20 image, 6 video", () => {
    for (const page of PAGES) {
      const demos = demosFor(page.mediaType);
      expect(demos).toHaveLength(page.mediaType === "image" ? 20 : 6);
      const hrefs = hrefsOf(page.html);
      for (const entry of demos)
        expect(hrefs).toContain(
          `/${page.locale}/create?tab=${entry.mediaType}&template=${entry.id}&v=${entry.version}`,
        );
      expect(
        page.html
          .split('id="demos"')[1]
          .split('id="billing"')[0]
          .match(/<article/g),
      ).toHaveLength(demos.length);
      expect(plain(page.html)).toContain(
        MESSAGES[page.locale].STUDIO.COMMON.RECREATE,
      );
    }
  });

  test("no link carries a prompt, and the page links to no other workspace", () => {
    for (const page of PAGES) {
      for (const href of hrefsOf(page.html)) {
        expect(href).not.toMatch(/prompt|sk-|key=/i);
        if (href.includes("/create"))
          expect(href).toMatch(
            /^\/(en|zh-CN)\/create(\?tab=(?:image|video|text)(?:&template=[a-z0-9-]+&v=\d+|&model=[A-Za-z0-9._:-]+)?)?$/,
          );
      }
      expect(page.html).not.toMatch(/href="#"|href=""/);
    }
  });

  test("zero broken images: every poster is a verified local AVIF + WebP pair", () => {
    for (const page of PAGES) {
      const demosHtml = page.html
        .split('id="demos"')[1]
        .split('id="billing"')[0];
      const images = [...demosHtml.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
      const sources = [...demosHtml.matchAll(/<source\b[^>]*>/g)].map(
        (m) => m[0],
      );
      const count = demosFor(page.mediaType).length;
      expect(images).toHaveLength(count);
      expect(sources).toHaveLength(count);
      for (const tag of images) {
        const src = /src="([^"]+)"/.exec(tag)?.[1] ?? "";
        expect(src).toMatch(
          /^\/images\/studio-demos\/[a-z0-9-]+\/poster\.webp$/,
        );
        expect(existsSync(join(ROOT, "public", src))).toBe(true);
        const entry = demosFor(page.mediaType).find((demo) =>
          src.includes(demo.id),
        )!;
        expect(tag).toContain(`width="${entry.width}"`);
        expect(tag).toContain(`height="${entry.height}"`);
        expect(/alt="[^"]+"/.test(tag)).toBe(true);
      }
      for (const tag of sources) {
        const src = /srcSet="([^"]+)"/.exec(tag)?.[1] ?? "";
        expect(src).toMatch(
          /^\/images\/studio-demos\/[a-z0-9-]+\/poster\.avif$/,
        );
        expect(existsSync(join(ROOT, "public", src))).toBe(true);
        expect(tag).toContain('type="image/avif"');
      }
      // No external media host and no hotlink anywhere on the page.
      expect(page.html).not.toMatch(/(src|srcSet|poster)="https?:/);
    }
  });

  test("the first four posters load eagerly, the rest lazily", () => {
    for (const page of PAGES) {
      const loading = [
        ...page.html.matchAll(/<img\b[^>]*loading="(\w+)"/g),
      ].map((m) => m[1]);
      expect(loading.slice(0, 4)).toEqual(["eager", "eager", "eager", "eager"]);
      expect(new Set(loading.slice(4))).toEqual(new Set(["lazy"]));
    }
  });

  test("a video card is a static poster: no <video>, no media request", () => {
    for (const page of PAGES.filter((p) => p.mediaType === "video")) {
      expect(page.html).not.toContain("<video");
      expect(page.html).not.toMatch(/\.mp4|autoplay/i);
      const text = plain(page.html);
      expect(text).toContain("8s · 720p");
      expect(text).toContain("6s · 1080p");
    }
  });

  test("local images describe the samples and only videos carry a reference badge", () => {
    for (const page of PAGES) {
      const copy = MESSAGES[page.locale].STUDIO;
      const text = plain(page.html);
      if (page.mediaType === "video")
        expect(text).toContain(copy.COMMON.COVER_BADGE);
      else
        expect(page.html).not.toContain(`>${copy.COMMON.COVER_BADGE}</span>`);
      expect(text).toContain(copy.LANDING.GALLERY_NOTE_LOCAL);
      expect(text).not.toContain(copy.LANDING.GALLERY_NOTE_CDN);
      const alts = [...page.html.matchAll(/<img\b[^>]*alt="([^"]+)"/g)].map(
        (m) => m[1],
      );
      for (const entry of demosFor(page.mediaType)) {
        expect(alts).toContain(entry.alt[page.locale]);
      }
    }
  });

  test("six scene filters plus All, as pressed-state buttons", () => {
    for (const page of PAGES) {
      const group = /<div role="group"[^>]*>(.*?)<\/div>/s.exec(
        page.html.slice(page.html.indexOf('id="demos"')),
      )?.[1];
      const buttons = [...(group ?? "").matchAll(/<button\b[^>]*>/g)].map(
        (m) => m[0],
      );
      expect(buttons).toHaveLength(7);
      expect(buttons[0]).toContain('aria-pressed="true"');
      for (const button of buttons.slice(1))
        expect(button).toContain('aria-pressed="false"');
      // A filter hides cards: all of them stay in the document.
      expect(page.html.match(/data-scene="/g)).toHaveLength(
        demosFor(page.mediaType).length,
      );
    }
    expect(plain(PAGES[0].html)).toContain("E-commerce");
    expect(plain(PAGES[1].html)).toContain("电商产品");
    expect(plain(PAGES[1].html)).toContain("社媒短视频");
  });

  test("image cards keep prompt summaries and primary links visible", () => {
    const html = PAGES[0].html;
    const card = /<article[^>]*>.*?<\/article>/s.exec(html)?.[0] ?? "";
    expect(card.match(/<h3/g)).toBeNull();
    expect(card.match(/<p\b/g)).toBeNull();
    const text = plain(card);
    expect(card).toContain('aria-label="Sneaker on white"');
    expect(text).toContain("gpt-image-2");
    expect(card).toContain("line-clamp-2");
    expect(card).not.toContain("group-hover:opacity-100");
    expect(text).toContain(STUDIO_DEMOS[0].prompt.en.slice(0, 20));
    expect(card).toContain("h-auto");
    expect(card).toContain("object-cover object-center");
    expect(card).not.toContain("data-price");
  });

  test("prices are the live catalog's, with their unit", () => {
    const prices = (locale: StudioLocale) =>
      plain(
        render(
          <>
            {[GPT_IMAGE, GEMINI_TOKENS, VEO_FAST].map((entry) => (
              <LivePrice key={entry.model_name} modelId={entry.model_name} />
            ))}
          </>,
          stateOf(CATALOG),
          locale,
        ),
      );
    const image = prices("en");
    expect(image).toContain("$0.04 / image");
    expect(image).toContain("$2.00 in / $12.00 out / 1M tokens");
    const video = prices("en");
    // Listed as the model page prints it, never multiplied by the seconds.
    expect(video).toContain("$0.40 / second");
    expect(video).not.toMatch(/\$3\.20|\$2\.40/);
    const zhImage = prices("zh-CN");
    expect(zhImage).toContain("$0.04 ／ 张");
  });

  test("an unlisted or unpriced model gets words, never $0", () => {
    const text = plain(
      render(<LivePrice modelId="unlisted-image" />, stateOf(CATALOG), "en"),
    );
    expect(text).toContain("Not in the catalog now");
    expect(
      plain(
        render(
          <LivePrice modelId={UNPRICED_IMAGE.model_name} />,
          stateOf(CATALOG),
          "en",
        ),
      ),
    ).toContain("Calculated at billing");
    for (const page of PAGES) {
      expect(plain(page.html)).not.toMatch(/\$0(\.0+)?(\s|$|\/)/);
      const prices = [
        ...page.html.matchAll(/data-price="(\w+)"[^>]*>([^<]*)</g),
      ];
      expect(prices.length).toBeGreaterThan(0);
      for (const [, state, label] of prices)
        if (state === "pending") expect(label).not.toContain("$");
    }
  });

  test("with no catalog the page still renders, with no price at all", () => {
    for (const mediaType of ["image", "video"] as const) {
      const html = landing(mediaType, "en", null);
      const text = plain(html);
      expect(text).toContain("Reading price");
      // The only "$" left is the shell variable in the code samples.
      expect(text).not.toMatch(/\$\d/);
      for (const entry of demosFor(mediaType))
        expect(hrefsOf(html)).toContain(
          `/en/create?tab=${entry.mediaType}&template=${entry.id}&v=${entry.version}`,
        );
      // No model page is linked on a guess.
      expect(hrefsOf(html).some((href) => /\/models\/[^/]+\//.test(href))).toBe(
        false,
      );
      expect(html).toContain("disabled");
      expect(hrefsOf(html)).toContain(`/en/create?tab=${mediaType}`);
    }
  });

  test("the quick prompt bar selects a live model and only opens the workspace", () => {
    const image = PAGES[0].html;
    const options = [...image.matchAll(/<option[^>]*value="([^"]*)"/g)].map(
      (m) => m[1],
    );
    expect(options).toEqual([
      "gpt-image-2",
      "gemini-3-pro-image",
      "gpt-image-1.5",
    ]);
    expect(hrefsOf(image)).toContain(
      "/en/create?tab=image&template=img-ecom-sneaker&v=1",
    );
    expect(plain(image)).toContain(
      "Nothing is generated or charged here. You confirm in Studio.",
    );
    const video = PAGES[2].html;
    expect(hrefsOf(video)).toContain(
      "/en/create?tab=video&template=vid-social-unboxing&v=1",
    );
    // Duration pills only where the kind has a duration.
    expect(plain(video)).toMatch(/4s 5s 6s 8s 10s/);
    expect(plain(image)).not.toMatch(/4s 5s 6s 8s 10s/);
    expect(image).not.toContain("<form");
  });

  test("three copyable samples on the request's own origin", () => {
    for (const page of PAGES) {
      const text = plain(page.html);
      for (const label of ["cURL", "TypeScript", "Python"])
        expect(text).toContain(label);
      expect(page.html.match(/role="tabpanel"/g)).toHaveLength(3);
      expect(text).toContain(`${SITE}/token`);
      expect(text).toContain(
        page.mediaType === "image"
          ? `POST ${env.apiUrl}/v1/images/generations`
          : `POST ${env.apiUrl}/v1/video/generations`,
      );
      expect(text).toContain("WANMO_API_KEY");
      expect(text).not.toMatch(/sk-[A-Za-z0-9]{8}/);
    }
  });

  test("the FAQ is rendered in full and is the array the JSON-LD uses", () => {
    for (const page of PAGES) {
      const t = createTranslator({
        locale: page.locale,
        messages: MESSAGES[page.locale],
      });
      const faq = studioFaqItems(t as never, page.mediaType);
      expect(faq).toHaveLength(STUDIO_FAQ_COUNT);
      expect(page.html.match(/<details/g)).toHaveLength(STUDIO_FAQ_COUNT);
      const text = plain(page.html);
      for (const entry of faq) {
        expect(entry.question).toMatch(/[?？]$/);
        expect(entry.answer).not.toMatch(/\{[a-zA-Z]+\}/);
        expect(text).toContain(entry.question);
        expect(text).toContain(entry.answer);
      }
    }
  });

  test("model links go to live catalog models only", () => {
    const image = hrefsOf(PAGES[0].html);
    expect(image).toContain("/en/models/openai/gpt-image-2");
    expect(image).toContain("/en/models/google/gemini-3-pro-image");
    expect(image).toContain("/en/models");
    // doubao-seedream is demoed but not in this catalog: no link to its page.
    expect(image.some((href) => href.includes("seedream"))).toBe(false);
    expect(hrefsOf(PAGES[2].html)).toContain(
      "/en/models/google/veo-3.1-fast-generate-preview",
    );
  });

  test("a configured CDN swaps the posters and still requests no video", () => {
    const previous = process.env.NEXT_PUBLIC_DEMO_CDN_ORIGIN;
    process.env.NEXT_PUBLIC_DEMO_CDN_ORIGIN = "https://media.example.com/";
    try {
      const html = landing("video", "en");
      const first = demosFor("video")[0];
      expect(html).toContain(
        `src="https://media.example.com/studio/demos/${first.id}/v1/poster.webp"`,
      );
      expect(html).toContain(`alt="${first.alt.en}"`);
      expect(html).not.toContain("<video");
      expect(html).not.toContain(".mp4");
      const text = plain(html);
      expect(text).toContain(en.STUDIO.LANDING.GALLERY_NOTE_CDN);
      expect(text).not.toContain(en.STUDIO.COMMON.COVER_BADGE);
      expect(html).toContain('aria-label="Unboxing clip"');
    } finally {
      if (previous === undefined)
        delete process.env.NEXT_PUBLIC_DEMO_CDN_ORIGIN;
      else process.env.NEXT_PUBLIC_DEMO_CDN_ORIGIN = previous;
    }
  });
});

// ---------------------------------------------------------------------------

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
  /data-studio-model="([^"]*)"/.exec(html)?.[1];

describe("/create (server render)", () => {
  test("text and embedded workspaces use the standard picker without a second model card", () => {
    for (const embedded of [true, false]) {
      const html = render(
        <StudioWorkspace
          locale="en"
          preset={{ kind: "none" }}
          initialTab="text"
          embedded={embedded}
          apiUrl="https://api.example.com"
          siteOrigin="https://example.com"
          keyVar="WANMO_API_KEY"
        />,
        stateOf(CATALOG),
        "en",
      );
      expect(html).toContain("<select");
      expect(html).toContain('data-testid="model-selector-trigger"');
      expect(plain(html)).toContain("API code");
      const text = plain(html);
      expect(text.indexOf("Example templates")).toBeLessThan(
        text.indexOf("Generated results"),
      );
      for (const label of [
        "Product launch",
        "PRD outline",
        "Code review",
        "Weekly review",
        "Comparison analysis",
        "Natural language polish",
        "Professional reply",
        "Social post rewrite",
        "Use prompt only",
        "History",
      ])
        expect(text).toContain(label);
      expect([...html.matchAll(/role="tab"/g)]).toHaveLength(3);

      expect(html).not.toContain(
        "data-studio-page" + (embedded ? '="true"' : '="false"'),
      );
      expect(html).toContain("@4xl:grid-cols-[400px_minmax(0,1fr)]");
    }
  });

  test("text templates fill without submitting and completed runs enter reusable history", () => {
    const result = Bun.spawnSync(
      [
        process.execPath,
        "--eval",
        `
      import { mock } from "bun:test";
      import { strict as assert } from "node:assert";
      import React, { act } from "react";
      import { createRoot } from "react-dom/client";
      import { parseHTML } from "linkedom";
      const { window } = parseHTML("<html><body><div id='root'></div></body></html>");
      const values = new Map();
      const storage = { getItem: key => values.get(key) ?? null, setItem: (key,value) => values.set(key,value), removeItem: key => values.delete(key) };
      Object.assign(window, { localStorage: storage, sessionStorage: storage, confirm: () => true });
      Object.assign(globalThis, { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true });
      let runs = 0;
      const copied = [];
      mock.module("next-intl", () => ({ useTranslations: () => key => key, useLocale: () => "en" }));
      mock.module("@/i18n/navigation", () => ({ Link: ({children, ...props}) => React.createElement("a", props, children), useRouter: () => ({push(){}}), getPathname: () => "/login" }));
      mock.module("@/hooks/auth/auth-hook", () => ({ useAuthQuery: () => ({data: {id: 1}, isFetching: false}) }));
      mock.module("@/hooks/ui/use-hydrated", () => ({ useHydrated: () => true }));
      mock.module("@/components/ui/button", () => ({ Button: ({variant,size,children,...props}) => React.createElement("button",props,children) }));
      mock.module("@/components/ui/icon", () => ({ Icon: () => null }));
      mock.module("@/components/elements/model/model-selector", () => ({ ModelSelector: () => null }));
      mock.module("sonner", () => ({ toast: {success(){},error(){}} }));
      mock.module("@/lib/utils/client", () => ({ copyText: async (_,text) => copied.push(text), downloadBlob(){} }));
      mock.module("./src/components/pages/navbar/studio/studio-shared", () => ({ useStudioCatalog: () => ({models: [{model_name: "text-model", type: "text", online:true, is_free:true}]}) }));
      mock.module("@/lib/studio/text-batch", () => ({ supportsTextEndpoint: () => true, estimateDraftCost: () => 0, sendDraft(){}, runDraftQueue: async (items,signal,onResult) => { runs++; for(const item of items) onResult(item.index,{state:"done",text:"Synthetic completed draft"}); } }));
      const { TextBatch } = await import("./src/components/pages/navbar/studio/text-batch");
      const root = createRoot(document.getElementById("root"));
      const button = label => [...document.querySelectorAll("button")].find(el => el.textContent.trim() === label);
      await act(async () => root.render(React.createElement(TextBatch,{handoff:null,onReturnToChat(){},apiUrl:"",siteOrigin:"",keyVar:"API_KEY"})));
      await act(async () => button("STUDIO.WORKSPACE.SAME").click());
      assert.equal(document.querySelector("textarea").value,"STUDIO.TEXT_PRESETS.LAUNCH.PROMPT");
      assert.equal(runs,0);
      const custom = [...document.querySelectorAll("form button")].find(el => el.textContent === "STUDIO.BATCH.CUSTOM");
      await act(async () => custom.click());
      await act(async () => button("STUDIO.LIBRARY.PROMPT_ONLY").click());
      assert.equal(custom.getAttribute("aria-pressed"),"true");
      assert.equal(runs,0);
      await act(async () => document.querySelector("form").dispatchEvent(new window.Event("submit",{bubbles:true,cancelable:true})));
      assert.equal(runs,1);
      assert.equal(document.querySelector('[role="tab"]').textContent,"STUDIO.TEXT_PRESETS.RESULTS");
      assert.equal(document.querySelector('[role="tab"]').getAttribute("aria-selected"),"true");
      const rows = JSON.parse(storage.getItem("wanmo.studio.text.history.v1"));
      assert.equal(rows[0].outputs[0],"Synthetic completed draft");
      assert.equal(rows[0].draft.scene,"CUSTOM");
      await act(async () => button("STUDIO.WORKSPACE.HISTORY").click());
      await act(async () => button("COMMON.COPY").click());
      assert.deepEqual(copied,["Synthetic completed draft"]);
      await act(async () => button("STUDIO.WORKSPACE.REUSE").click());
      assert.equal(document.querySelector("textarea").value,rows[0].draft.prompt);
      await act(async () => button("STUDIO.WORKSPACE.CLEAR").click());
      assert.equal(storage.getItem("wanmo.studio.text.history.v1"),null);
      await act(async () => root.unmount());
    `,
      ],
      { cwd: process.cwd(), env: process.env },
    );
    expect(result.stderr.toString()).toBe("");
    expect(result.exitCode).toBe(0);
  });

  test("a blank workspace: both tabs, a live model, guest submit", () => {
    const html = workspace({ kind: "none" });
    const text = plain(html);
    expect([...html.matchAll(/<h1/g)]).toHaveLength(0);
    expect(text).toContain("Image");

    expect(selected(html)).toBe("gpt-image-2");
    expect(text).toContain("Log in to generate");
    expect(text).toContain("Your draft stays in this tab");
    expect(html).not.toContain('role="status"');
    expect(text).toContain("Inspiration");
    expect(html).toContain("<select");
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
    expect(text).toContain("Inspiration");
    expect(html).toContain("<select");
    expect(html).not.toContain("/images/models/");
    expect(html).toContain("/images/studio-demos/");
    expect(text).toContain("My favorites");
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
    expect(text).toContain("Reference image");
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
    expect(video).toContain("$0.40 / request × 1");
    expect(video).toContain("≈ $0.40");
  });

  test("video formulas follow billing at 4s and 8s while catalog labels stay shared", () => {
    const cases: [StudioPreset, number][] = [
      [{ kind: "model", modelId: VEO_FAST.model_name }, 4],
      [
        { kind: "template", templateId: "vid-social-unboxing", stale: false },
        8,
      ],
    ];
    for (const [preset, duration] of cases) {
      for (const perCall of [true, false]) {
        const video = {
          ...VEO_FAST,
          public_price: perCall ? VEO_FAST.public_price : undefined,
        };
        const catalog = { ...CATALOG, models: [video] };
        const text = plain(workspace(preset, "en", catalog));
        expect(text).toContain(
          perCall ? "≈ $0.40" : duration === 4 ? "≈ $1.60" : "≈ $3.20",
        );
        expect(text).toContain(
          perCall ? "$0.40 / request × 1" : `$0.40 / second × 1 × ${duration}s`,
        );
        if (perCall) expect(text).not.toMatch(/× (4|8)s/);
        const price = plain(
          render(
            <LivePrice modelId={video.model_name} />,
            stateOf(catalog),
            "en",
          ),
        );
        expect(price).toContain("$0.40 / second");
      }
    }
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
    expect(plain(html)).toContain("API code");
    expect(html).not.toContain("<pre");
    expect(html).toContain("<select");
  });
});

// ---------------------------------------------------------------------------

describe("model page Quick Generate panel", () => {
  const panel = (source: StudioCatalogModel, locale: StudioLocale = "en") => {
    const caps = studioCapabilities(source)!;
    const defaults = defaultStudioParams(caps);
    return render(
      <ModelQuickGeneratePanel
        modelName={source.model_name}
        mediaType={caps.mediaType}
        modes={caps.modes}
        defaults={defaults}
        pills={studioParamPills(defaults)}
      />,
      stateOf(),
      locale,
    );
  };

  test("an image model: modes, defaults and one link to /create", () => {
    const html = panel(GPT_IMAGE);
    const text = plain(html);
    expect(text).toContain("Quick Generate");
    expect(text).toContain("Text to image");
    expect(text).toContain("Image to image");
    expect(text).toContain("1:1");
    expect(text).toContain("1024px");
    expect(text).not.toContain("$");
    expect(text).toContain(
      "A ceramic mug on a wooden desk, soft morning light",
    );
    expect(hrefsOf(html)).toEqual([
      "/en/create?tab=image&template=img-ecom-sneaker&v=1",
    ]);
    expect(text).toContain("Open in Studio");
    expect(html).toContain('aria-pressed="true"');
    expect(text).toContain("Form");
    expect(text).toContain("JSON");
  });

  test("a video model: duration pill, no duplicate price or parallel /model route", () => {
    const html = panel(VEO_TEXT_ONLY, "zh-CN");
    const text = plain(html);
    expect(text).toContain("快速试用");
    expect(text).toContain("文生视频");
    expect(text).not.toContain("图生视频");
    expect(text).toContain("16:9");
    expect(text).toContain("720p");
    expect(text).toContain("4s");
    expect(text).not.toContain("$");
    expect(hrefsOf(html)).toEqual([
      "/zh-CN/create?tab=video&template=vid-ecom-turntable&v=1",
    ]);
    expect(html).not.toMatch(/href="\/[^"]*\/model\//);
  });

  test("an unpriced model also leaves billing to the pricing card", () => {
    const text = plain(panel(UNPRICED_IMAGE));
    expect(text).not.toContain("Calculated at billing");
    expect(text).not.toContain("$");
  });

  test("text, audio and embedding models get no panel", () => {
    expect(studioCapabilities(TEXT)).toBeNull();
    expect(
      studioCapabilities(model({ model_name: "gpt-audio", type: "audio" })),
    ).toBeNull();
  });

  test("the model page embeds it for image and video models only", () => {
    const source = readFileSync(
      join(ROOT, "src/components/pages/navbar/models/detail/model-detail.tsx"),
      "utf8",
    );
    expect(source).toContain("<ModelQuickGeneratePanel");
    expect(source).toContain("const studio = studioCapabilities(m)");
    expect(source).toContain("!props.offline && studio && studioDefaults");
    expect(existsSync(join(ROOT, "src/app/[locale]/(navbar)/model"))).toBe(
      false,
    );
  });
});

// ---------------------------------------------------------------------------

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
        noarchive: true,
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
    // Per-user workspaces keep noindex and also disallow crawling.
    expect(
      (privateRoutes.static as readonly string[]).includes("/create"),
    ).toBe(true);
    expect(pathnames["/image"]["zh-CN"]).toBe("/image");
    expect(pathnames["/image/[id]"]["zh-CN"]).toBe("/image/[id]");
    for (const file of [
      "src/app/[locale]/(image)/image/page.tsx",
      "src/app/[locale]/(image)/image/[id]/page.tsx",
      "src/app/[locale]/(navbar)/ai-image/page.tsx",
      "src/app/[locale]/(navbar)/ai-video/page.tsx",
      "src/app/[locale]/(workspace)/create/page.tsx",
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

describe("workspace template safety", () => {
  test("landing galleries fill three or four columns while workspace density stays bounded", () => {
    for (const workspace of [false, true]) {
      const gallery = (mediaType: StudioMediaType) =>
        render(
          <DemoGallery
            mediaType={mediaType}
            locale="en"
            workspace={workspace}
          />,
          stateOf(CATALOG),
          "en",
        );
      const video = gallery("video");
      const image = gallery("image");
      const grid = (html: string) =>
        /<ul class="([^"]+)"/.exec(html)?.[1] ?? "";
      if (workspace) {
        expect(grid(video)).toBe(grid(image));
        expect(grid(video)).toContain("@3xl/canvas:columns-4");
        expect(grid(video)).not.toContain("columns-5");
      } else {
        expect(grid(video)).toContain("grid-cols-1");
        expect(grid(video)).toContain("lg:grid-cols-3");
        expect(grid(video)).not.toContain("xl:grid-cols-4");
        expect(grid(image)).toContain("xl:grid-cols-4");
        expect(grid(image)).not.toContain("columns-");
        expect(video).toContain("aspect-[16/10]");
        expect(image).toContain("aspect-[4/3]");
        expect(image).toContain("object-cover object-center");
        expect(
          [
            [video, "16/10"],
            [image, "4/3"],
          ].every(([html, ratio]) =>
            html.includes(
              `class="relative aspect-[${ratio}] shrink-0 overflow-hidden"><picture class="absolute inset-0 block h-full w-full">`,
            ),
          ),
        ).toBe(true);
        expect(image).toContain("flex h-full flex-col");
        expect(image).toContain("mt-auto");
      }
      expect(video).toContain("[scrollbar-width:none]");
    }
  });

  test("local workspaces display generated posters and disable unlisted settings", () => {
    const html = render(
      <DemoGallery
        mediaType="image"
        locale="en"
        workspace
        onRecreate={() => {}}
        onPrompt={() => {}}
      />,
      stateOf(CATALOG),
      "en",
    );
    expect(html).not.toContain("/images/models/");
    expect(html).toContain("/images/studio-demos/");
    const unavailable = html
      .split("<article")
      .find((part) => part.includes("gemini-3.1-flash-lite-image"))!;
    expect(unavailable).toMatch(/<button[^>]*disabled/);
    expect(unavailable).toContain('title="Not in the catalog now"');
    expect(unavailable).not.toContain("Copy prompt");
    expect(unavailable).toContain("line-clamp-2");
    expect(unavailable).not.toContain("group-hover:visible");
    expect(unavailable).toContain('aria-haspopup="dialog"');
    expect(html).not.toContain("veo-");
  });
  test("failed posters remove their entire list item in both gallery views", () => {
    const result = Bun.spawnSync(
      [
        process.execPath,
        "--eval",
        `
      import { mock } from "bun:test";
      import { strict as assert } from "node:assert";
      import React, { act } from "react";
      import { createRoot } from "react-dom/client";
      import { parseHTML } from "linkedom";
      const { window } = parseHTML("<html><body><div id='root'></div></body></html>");
      Object.assign(globalThis, { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true });
      mock.module("next-intl", () => ({ useTranslations: () => key => key }));
      mock.module("@/i18n/navigation", () => ({ Link: ({prefetch, ...props}) => React.createElement("a", props) }));
      mock.module("@/components/elements/brand/vendor-icon", () => ({ VendorIcon: () => null }));
      mock.module("./src/components/pages/navbar/studio/studio-shared", () => ({
        useStudioCatalog: () => ({models: []}), LivePrice: () => null, ParamPills: () => null,
      }));
      mock.module("@/components/ui/dialog", () => ({
        Dialog: ({children}) => children,
        DialogTrigger: props => React.createElement("button", props),
        DialogContent: () => null, DialogTitle: () => null,
      }));
      const { DemoGallery } = await import("./src/components/pages/navbar/studio/demo-gallery");
      for (const promptView of [false, true]) {
        const root = createRoot(document.getElementById("root"));
        await act(async () => root.render(React.createElement(DemoGallery, {mediaType: "image", locale: "en", workspace: true})));
        if (promptView) {
          const toggle = [...document.querySelectorAll("button")].find(button => button.textContent === "STUDIO.COMMON.PROMPT");
          await act(async () => toggle.click());
          assert.ok(document.querySelector("article").className.includes("flex items-start"));
        }
        const poster = document.querySelector("article img");
        const item = poster.closest("li");
        const id = item.querySelector("article").getAttribute("data-demo-id");
        const count = document.querySelectorAll("ul > li").length;
        assert.ok(count > 1);
        await act(async () => poster.dispatchEvent(new window.Event("error")));
        assert.equal(item.isConnected, false);
        assert.equal(document.querySelector('[data-demo-id="' + id + '"]'), null);
        assert.equal(document.querySelectorAll("ul > li").length, count - 1);
        await act(async () => root.unmount());
      }
      `,
      ],
      { cwd: process.cwd(), env: process.env },
    );
    expect(result.stderr.toString()).toBe("");
    expect(result.exitCode).toBe(0);
  });
  test("video templates only and no duplicate shell controls in a split", () => {
    const html = render(
      <DemoGallery mediaType="video" locale="en" workspace />,
      stateOf(CATALOG),
      "en",
    );
    expect(html).not.toContain("gpt-image-");
    expect(plain(html)).toContain("veo-");
    const embedded = render(
      <StudioWorkspace
        locale="en"
        preset={{ kind: "none" }}
        embedded
        apiUrl="https://example.com"
        siteOrigin="https://example.com"
        keyVar="API_KEY"
      />,
      stateOf(CATALOG),
      "en",
    );
    expect(embedded).not.toContain("data-brand-lockup");
    expect(embedded).not.toContain("Switch language");
  });
  test("create has one route, an auth shell, and no public navigation", () => {
    expect(
      existsSync(join(ROOT, "src/app/[locale]/(navbar)/create/page.tsx")),
    ).toBe(false);
    const shell = readFileSync(
      join(ROOT, "src/app/[locale]/(workspace)/layout.tsx"),
      "utf8",
    );
    expect(existsSync(join(ROOT, "src/app/[locale]/(chat)"))).toBe(false);
    expect(existsSync(join(ROOT, "src/app/[locale]/(studio)"))).toBe(false);
    expect(shell.match(/<SidebarLayout/g)).toHaveLength(1);
    const split = readFileSync(
      join(
        ROOT,
        "src/components/pages/sidebar/chat/layout/chat-studio-split.tsx",
      ),
      "utf8",
    );
    expect(split).toContain(
      'if (pathname === "/create") return props.children',
    );
    const host = readFileSync(
      join(ROOT, "src/components/provider/app/chat-task-host.tsx"),
      "utf8",
    );
    expect(host).toContain("chat|create");
    expect(shell).toContain("AuthHydration");
    expect(shell).toContain("AuthRedirectCleanup");
    expect(shell).not.toContain("<Navbar");
    expect(shell).not.toContain("<Footer");
  });
});

describe("navigation and footer", () => {
  test("Images, Video and Studio have direct links and the old image entry is retired", () => {
    for (const authenticated of [false, true]) {
      const bar = barNavigation(authenticated);
      for (const [name, href] of [
        ["NAV.AI_IMAGE", "/ai-image"],
        ["NAV.AI_VIDEO", "/ai-video"],
        ["NAV.STUDIO", "/create"],
      ] as const) {
        const item = bar.find((entry) => entry.name === name);
        expect([name, item?.href, item?.submenu]).toEqual([
          name,
          href,
          undefined,
        ]);
      }
      expect(
        navigation(authenticated).some((item) => item.href === "/image"),
      ).toBe(false);
    }
  });

  test("the bar labels are one short word each", () => {
    expect([en.NAV.AI_IMAGE, en.NAV.AI_VIDEO, en.NAV.STUDIO]).toEqual([
      "Images",
      "Video",
      "Studio",
    ]);
    expect([zh.NAV.AI_IMAGE, zh.NAV.AI_VIDEO, zh.NAV.STUDIO]).toEqual([
      "图片",
      "视频",
      "工作台",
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
    join(
      ROOT,
      "src/components/pages/navbar/models/detail/model-quick-generate-panel.tsx",
    ),
  ];

  test("no micro text, pseudo-HUD, wide tracking, uppercase labels or chat variables", () => {
    expect(files.length).toBeGreaterThanOrEqual(8);
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      expect(source).not.toContain("\uFFFD");
      expect(source).not.toMatch(/text-\[[0-9.]+(px|rem)\]/);
      expect(source).not.toMatch(
        /matrix-(hud-card|term-bar|kicker|badge|pulse)/,
      );
      expect(source).not.toMatch(/NODE \/\/ |\/\/ TELEMETRY|'\/\/ /);
      expect(source).not.toMatch(/tracking-\[0\.(0[6-9]|[1-9][0-9]*)em\]/);
      expect(source).not.toMatch(/(^|[ "])uppercase([ "]|$)/m);
      expect(source).not.toMatch(/rounded-(md|lg|xl|2xl|full)/);
    }
  });

  test("the chat internals are untouched by the studio", () => {
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      expect(source).not.toMatch(/pages\/sidebar\/chat|lib\/ai\/chat/);
    }
  });
});

test("completed results expose preview, edit, reuse and download for each image", () => {
  const server = new QueryClient();
  server.setQueryData(queryKeys.imageSnapshot("batch"), {
    prompt: "product photograph",
    model: "gpt-image-1",
    params: { width: 1536, height: 1024 },
    images: [1, 2].map((index) => ({
      src: `data:image/png;base64,AAAA${index}`,
      mimeType: "image/png",
    })),
  });
  const html = render(
    <MediaResult
      run={{
        input: { kind: "image", prompt: "product photograph" },
        snapshotId: "batch",
      }}
      disabled={false}
      onReturnToChat={() => {}}
      onReplaySnapshot={() => {}}
      onReviewPrompt={() => {}}
      onReuse={() => {}}
      onEdit={() => {}}
      onPreview={() => {}}
    />,
    dehydrate(server),
    "en",
  );
  const text = plain(html);
  expect(text.match(/Enlarge/g)?.length).toBe(2);
  expect(text.match(/Edit image/g)?.length).toBe(2);
  expect(html.match(/download=/g)?.length).toBe(2);
  expect(html).toContain("cursor-zoom-in");
});
