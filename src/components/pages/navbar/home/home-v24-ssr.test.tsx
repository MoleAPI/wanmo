import { describe, expect, test } from "bun:test";
import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
  QueryClientProvider,
  type DehydratedState,
} from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import en from "../../../../../public/i18n/en.json";
import zh from "../../../../../public/i18n/zh-CN.json";
import { BrandLockup, CompanyName } from "@/components/elements/brand/brand";
import { ScrambleRotate } from "@/components/elements/fx/scramble-rotate";
import { usePricingBrowseQuery } from "@/hooks/models/pricing-hook";
import { queryKeys } from "@/lib/react-query/keys";
import { CallReceiptPrinter } from "./call-receipt-printer";
import { HERO_STRIP_SLUGS } from "./featured-clients";
import { HeroClientStrip } from "./hero-client-strip";
import type { GalleryModel } from "./model-gallery";
import { ModelGallerySection } from "./model-gallery-section";
import { StatsPanel } from "./stats-panel";

/*
 * Server render of every v2.4 home client component, in the two orders that
 * matter for React #418: the browser hydrates the page boundary first, the
 * server may have built layout chrome before it. Same props + same
 * dehydrated state must give byte-identical HTML both ways, and nothing
 * random (glyph noise, Math.random, Date) may reach the markup.
 */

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
  supported_endpoint_types: [],
  ...over,
});

const verified = (
  name: string,
  vendor: string,
  rates: { input: number; output: number },
  list: { input: number; output: number },
) =>
  model({
    model_name: name,
    vendor,
    input_price: rates.input,
    output_price: rates.output,
    public_price: {
      tier: "default",
      ratio: 1,
      unit: "usd_per_million_tokens",
      rates,
      comparison: {
        kind: "provider_official",
        rates: list,
        source_url: "https://example.com/pricing",
        source_checked_at: "2026-11-01",
      },
    },
  });

const BROWSE = {
  models: [
    verified(
      "claude-opus-5",
      "Anthropic",
      { input: 3, output: 15 },
      { input: 5, output: 25 },
    ),
    model({
      model_name: "claude-sonnet-5",
      vendor: "Anthropic",
      input_price: 1,
      output_price: 5,
    }),
    model({
      model_name: "gpt-6",
      vendor: "OpenAI",
      input_price: 2,
      output_price: 8,
    }),
    verified(
      "deepseek-v4",
      "DeepSeek",
      { input: 0.3, output: 1.2 },
      { input: 0.5, output: 2 },
    ),
    model({
      model_name: "gemini-3-pro",
      vendor: "Google",
      input_price: 2,
      output_price: 12,
    }),
    model({
      model_name: "qwen-4",
      vendor: "Alibaba",
      input_price: 1,
      output_price: 3,
    }),
    model({ model_name: "gpt-image-2", vendor: "OpenAI", type: "image" }),
    model({
      model_name: "veo-3.1-generate-preview",
      vendor: "Google",
      type: "video",
      is_fixed_price: true,
      fixed_price: 0.4,
    }),
    model({
      model_name: "kling-v3",
      vendor: "Kling",
      type: "video",
      is_fixed_price: true,
      fixed_price: 0.3,
    }),
    model({
      model_name: "doubao-seedream-5-5-261028",
      vendor: "ByteDance",
      type: "image",
      is_fixed_price: true,
      fixed_price: 0.03,
    }),
  ],
};

const COUNTS = { models: 87, free: 0, paid: 87, vendors: 5 };

function pageState(stats: {
  token_used: number;
  count: number;
  avg_tpm: number;
}): DehydratedState {
  const server = new QueryClient();
  server.setQueryData(queryKeys.pricingCounts(), COUNTS);
  server.setQueryData(queryKeys.pricingBrowse(), BROWSE);
  server.setQueryData(queryKeys.statsHistory(), stats);
  return dehydrate(server);
}

const LIVE = { token_used: 1_234_567_890, count: 98_765, avg_tpm: 42_000 };
const ZERO = { token_used: 0, count: 0, avg_tpm: 0 };

function render(
  page: ReactNode,
  state: DehydratedState,
  opts: { chrome?: ReactNode; locale?: "en" | "zh-CN" } = {},
) {
  const locale = opts.locale ?? "en";
  return renderToString(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "en" ? en : zh}
      timeZone="UTC"
    >
      <QueryClientProvider client={new QueryClient()}>
        {opts.chrome}
        <HydrationBoundary state={state}>
          <main>{page}</main>
        </HydrationBoundary>
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

const main = (html: string) =>
  html.slice(html.indexOf("<main>"), html.indexOf("</main>"));

/** Server order (chrome built first) vs the browser's (boundary first). */
function expectHydrationParity(page: ReactNode, state: DehydratedState) {
  function Chrome() {
    usePricingBrowseQuery();
    return null;
  }
  const client = main(render(page, state));
  expect(main(render(page, state))).toBe(client);
  // A layout piece that only reads the catalog AFTER hydration (the
  // footer-free-link pattern) must not change the page HTML.
  expect(main(render(page, state, { chrome: <span /> }))).toBe(client);
  return {
    client,
    eagerChrome: main(render(page, state, { chrome: <Chrome /> })),
  };
}

const plain = (html: string) =>
  html
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

describe("v2.4 §1 ScrambleRotate: deterministic first phrase", () => {
  const words = ["CODE.", "AGENTS.", "MEDIA.", "MODELS."];

  test("server HTML is the first phrase as plain text, no glyph noise", () => {
    const html = renderToString(<ScrambleRotate words={words} />);
    expect(html).toContain(
      'data-scramble-rotate="" class="whitespace-nowrap">CODE.</span>',
    );
    expect(html).not.toContain("opacity-60");
    expect(renderToString(<ScrambleRotate words={words} />)).toBe(html);
  });

  test("screen readers get every phrase once; the animated span is hidden", () => {
    const html = renderToString(<ScrambleRotate words={words} />);
    expect(html).toContain(
      '<span class="sr-only">CODE. AGENTS. MEDIA. MODELS.</span>',
    );
    expect(html).toContain('aria-hidden="true" data-scramble-rotate=""');
  });

  test("CJK phrases render the same way", () => {
    const html = renderToString(
      <ScrambleRotate
        words={["写代码。", "跑 Agent。", "生图视频。", "直达生产。"]}
      />,
    );
    expect(html).toContain('class="whitespace-nowrap">写代码。</span>');
  });
});

describe("v2.4 §2 StatsPanel: original two tiers, always visible", () => {
  test("a cold or test catalog still renders the card, with zeros", () => {
    const html = main(render(<StatsPanel />, pageState(ZERO)));
    const text = plain(html);
    expect(text).toContain("Tokens Served");
    expect(text).toContain("Requests");
    expect(text).toContain("Tokens / min");
    expect(text).toContain("Live");
    expect(html.match(/>0</g) ?? []).toHaveLength(3);
    expect(html).toContain("grid grid-cols-2 gap-px");
  });

  test("live counts are formatted with the page locale", () => {
    const html = main(render(<StatsPanel />, pageState(LIVE)));
    expect(html).toContain(">1,234,567,890<");
    expect(html).toContain(">98,765<");
    expect(html).toContain(">42,000<");
    expect(html).toContain('href="/en/status"');
  });

  test("hydration parity", () => {
    expectHydrationParity(<StatsPanel />, pageState(LIVE));
  });
});

describe("v2.4 §4 CallReceiptPrinter: honest receipt from the catalog", () => {
  test("header, four rows drawn from the verified models, each with a struck official price", () => {
    const html = main(render(<CallReceiptPrinter />, pageState(LIVE)));
    const text = plain(html);
    expect(text).toContain("Live Receipt");
    expect(text).toContain("Est. public rates");
    for (const client of ["Claude Code", "Codex", "DSH", "Cursor"])
      expect(text).toContain(client);
    // Only the two models with a verified provider_official price are ever
    // printed while the catalog has any.
    for (const name of ["claude-opus-5", "deepseek-v4"])
      expect(text).toContain(name);
    for (const name of ["gpt-6", "gemini-3-pro", "claude-sonnet-5", "qwen-4"])
      expect(text).not.toContain(name);
    // Every visible row is struck (the inert outgoing row comes after them).
    const visible = html.slice(0, html.indexOf('inert=""'));
    expect(visible.match(/<s>/g) ?? []).toHaveLength(4);
    // 24,816 in, 1,932 out on claude-opus-5 at $3 / $15 vs $5 / $25.
    expect(text).toContain("24,816 → 1,932");
    expect(text).not.toMatch(/\d in · /);
    expect(text).toContain("$0.1034");
    expect(text).toContain("$0.1724");
    expect(text).toMatch(/Saved \(4 calls\) -\d+% \$0\.\d{4}/);
    expect(html).toContain("wm-printer-slot");
    expect(html).toContain("wm-receipt-edge");
  });

  test("the zh-CN footer uses the localized savings label", () => {
    const text = plain(
      main(
        render(<CallReceiptPrinter />, pageState(LIVE), { locale: "zh-CN" }),
      ),
    );
    expect(text).toContain("调用小票");
    expect(text).toContain("按公开报价估算");
    expect(text).toMatch(/这 4 笔省下 -\d+% \$0\.\d{4}/);
  });

  test("no verified price anywhere: the total billed, never a saving", () => {
    const state = (() => {
      const server = new QueryClient();
      server.setQueryData(queryKeys.pricingBrowse(), {
        models: BROWSE.models.map(({ public_price: _drop, ...m }) => m),
      });
      return dehydrate(server);
    })();
    const html = main(render(<CallReceiptPrinter />, state));
    expect(html).not.toContain("<s>");
    expect(plain(html)).toMatch(/Billed \(4 calls\) \$\d+\.\d+/);
    expect(plain(html)).not.toContain("Saved");
  });

  test("the first paint does not replay the feed; the outgoing row is inert", () => {
    const html = main(render(<CallReceiptPrinter />, pageState(LIVE)));
    expect(html).not.toContain("data-feed");
    expect(html.match(/inert=""/g) ?? []).toHaveLength(1);
  });

  test("hydration parity", () => {
    expectHydrationParity(<CallReceiptPrinter />, pageState(LIVE));
  });
});

describe("v2.4 §5 ModelGallerySection: two rows, at most three text lines per card", () => {
  const html = main(render(<ModelGallerySection />, pageState(LIVE)));

  test("a text row and a video / image row, each a labelled carousel", () => {
    expect(html).toContain('data-showcase="text"');
    expect(html).toContain('data-showcase="media"');
    expect(html.match(/aria-roledescription="carousel"/g) ?? []).toHaveLength(
      2,
    );
    expect(html.match(/aria-label="Previous models"/g) ?? []).toHaveLength(2);
    expect(html.match(/aria-label="Next models"/g) ?? []).toHaveLength(2);
    // Both rows open at card 0 on the server.
    expect(html).toContain('aria-label="Go to model 1" aria-current="true"');
  });

  test("every card has exactly the three lines: name, price, tag", () => {
    const cards = html.split('data-card-lines=""').slice(1);
    expect(cards.length).toBeGreaterThanOrEqual(8);
    for (const card of cards) {
      const body = card.slice(0, card.indexOf("</a>"));
      const lines = body.match(/data-card-line="(\w+)"/g) ?? [];
      expect(lines).toEqual([
        'data-card-line="name"',
        'data-card-line="price"',
        'data-card-line="tag"',
      ]);
    }
  });

  test("row one draws home-only text covers, row two the shared raster covers", () => {
    expect(html).toContain('data-showcase-motif="rays"');
    expect(html).toContain('data-showcase-motif="hexes"');
    expect(html).toContain("/images/models/gpt-image-2.webp");
    expect(html).toContain("/images/models/veo-3.1-generate-preview.webp");
  });

  test("-XX% only on verified provider_official models", () => {
    // claude-opus-5 ($3/$15 vs $5/$25) and deepseek-v4 ($0.3/$1.2 vs $0.5/$2).
    expect(html.match(/data-discount-badge=""/g) ?? []).toHaveLength(2);
    expect(plain(html).match(/-40% vs official price/g) ?? []).toHaveLength(2);
    expect(plain(html).match(/-\d+%/g) ?? []).toHaveLength(2);
    expect(plain(html)).not.toContain("Save ");
    expect(plain(html)).toContain("Top pick for Claude Code");
    expect(plain(html)).toContain("Cinema-grade text-to-video");
  });

  test("hydration parity", () => {
    expectHydrationParity(<ModelGallerySection />, pageState(LIVE));
  });
});

describe("v2.4 §10 HeroClientStrip: two rows, eighteen real guides", () => {
  const html = renderToString(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <HeroClientStrip />
    </NextIntlClientProvider>,
  );

  test("two rows, the second drifting in reverse", () => {
    expect(html).toContain('data-row="agents"');
    expect(html).toContain('data-row="desktop"');
    expect(html.match(/data-reverse=""/g) ?? []).toHaveLength(1);
  });

  test("every slug links to its own integration guide, once in the tab order", () => {
    for (const slug of HERO_STRIP_SLUGS) {
      const links = html.match(
        new RegExp(`<a[^>]*href="/en/docs/integrations/${slug}"[^>]*>`, "g"),
      );
      // Rendered twice for the loop; the copy is out of the tab order.
      expect(links).toHaveLength(2);
      expect(links?.filter((l) => l.includes('tabindex="-1"'))).toHaveLength(1);
    }
  });

  test("clients without a cleared mark get a monogram, never a borrowed logo", () => {
    for (const name of ["LobeHub", "DSH Desktop", "Goose", "Amp", "Pi"])
      expect(plain(html)).toContain(name);
    expect(html).toMatch(/wm-pill[^"]*">DSH</);
    expect(html).toMatch(/wm-pill[^"]*">G</);
  });
});

describe("v2.4 §9 two-tone wordmark and the matched lockup", () => {
  test("WAN and MO are separate even-odd paths with their own colour classes", () => {
    const html = renderToString(<CompanyName />);
    expect(html).toContain('class="wanmo-wordmark-wan"');
    expect(html).toContain('class="wanmo-wordmark-mo"');
    expect(html.match(/fill-rule="evenodd"/g) ?? []).toHaveLength(2);
    expect(html).toContain('<span class="sr-only">');
  });

  test("the lockup centres a smaller wordmark beside the mark", () => {
    const html = renderToString(<BrandLockup size={28} />);
    expect(html).toContain("width:28px;height:28px");
    expect(html).toContain("gap-3");
    expect(html).not.toContain("translate-y-");
    expect(html).not.toContain("scale-[1.12]");
    expect(html).toContain("height:calc(28px * 0.60)");
    const css = renderToString(<BrandLockup size="var(--wanmo-mark)" />);
    expect(css).toContain("height:calc(var(--wanmo-mark) * 0.60)");
  });
});

describe("Wave-4 1.2 home cards: verified -XX% badge, else a compact price", () => {
  const fixed = (
    name: string,
    vendor: string,
    type: string,
    unit: "usd_per_image" | "usd_per_call",
    price: number,
    list?: number,
  ) =>
    model({
      model_name: name,
      vendor,
      type,
      is_fixed_price: true,
      fixed_price: price,
      public_price: {
        tier: "default",
        ratio: 1,
        unit,
        rates: { fixed: price },
        ...(list !== undefined && {
          comparison: {
            kind: "provider_official",
            rates: { fixed: list },
            source_url: "https://example.com/pricing",
            source_checked_at: "2026-11-01",
          },
        }),
      },
    } as Partial<GalleryModel>);

  const CATALOG = {
    models: [
      // Text row. Verified: -35% and -15%.
      verified(
        "claude-opus-5",
        "Anthropic",
        { input: 9.75, output: 48.75 },
        { input: 15, output: 75 },
      ),
      verified(
        "gpt-6",
        "OpenAI",
        { input: 1.7, output: 6.8 },
        { input: 2, output: 8 },
      ),
      // Not verified: token price, and a per-call text model.
      model({
        model_name: "gemini-3-pro",
        vendor: "Google",
        input_price: 0.5,
        output_price: 2.5,
      }),
      model({
        model_name: "search-agent-2",
        vendor: "Perplexity",
        is_fixed_price: true,
        fixed_price: 0.2,
      }),
      // An official price that is not above ours: no badge.
      verified(
        "deepseek-v4",
        "DeepSeek",
        { input: 0.5, output: 2 },
        { input: 0.5, output: 2 },
      ),
      // Media row. Verified per image: -25%.
      fixed(
        "doubao-seedream-5-5-261028",
        "ByteDance",
        "image",
        "usd_per_image",
        0.03,
        0.04,
      ),
      // Not verified: per image, per second, token-priced image.
      fixed("flux-2-pro", "Black Forest Labs", "image", "usd_per_image", 0.04),
      model({
        model_name: "kling-v3",
        vendor: "Kling",
        type: "video",
        is_fixed_price: true,
        fixed_price: 0.3,
      }),
      model({
        model_name: "gpt-image-2",
        vendor: "OpenAI",
        type: "image",
        input_price: 5,
        output_price: 40,
      }),
    ],
  };

  function catalogState(): DehydratedState {
    const server = new QueryClient();
    server.setQueryData(queryKeys.pricingCounts(), COUNTS);
    server.setQueryData(queryKeys.pricingBrowse(), CATALOG);
    return dehydrate(server);
  }

  const html = main(render(<ModelGallerySection />, catalogState()));
  const zhHtml = main(
    render(<ModelGallerySection />, catalogState(), { locale: "zh-CN" }),
  );

  /** The text of the element that carries `marker`, up to the next line. */
  function lineText(body: string, marker: string, next?: string): string {
    const from = body.indexOf(">", body.indexOf(marker)) + 1;
    const to = next ? body.lastIndexOf("<", body.indexOf(next)) : body.length;
    return plain(body.slice(from, to));
  }

  /** model name -> the plain text of its price line, in card order. */
  function priceLines(source: string): Record<string, string> {
    const out: Record<string, string> = {};
    for (const card of source.split('data-card-lines=""').slice(1)) {
      const body = card.slice(0, card.indexOf("</a>"));
      // The model name itself; the vendor mark before it is not text.
      const name = /<span class="truncate">([^<]*)<\/span>/.exec(body)?.[1];
      if (!name) throw new Error("card without a model name");
      out[name] = lineText(
        body,
        'data-card-line="price"',
        'data-card-line="tag"',
      );
    }
    return out;
  }

  const lines = priceLines(html);

  test("every card of both rows is in the render", () => {
    expect(Object.keys(lines).sort()).toEqual(
      CATALOG.models.map((m) => m.model_name).sort(),
    );
  });

  test("verified text and media cards show a prominent -XX% badge with a short cue", () => {
    expect(lines["claude-opus-5"]).toBe("-35% vs official price");
    expect(lines["gpt-6"]).toBe("-15% vs official price");
    expect(lines["doubao-seedream-5-5-261028"]).toBe("-25% vs official price");
    const badges = html.match(/<span[^>]*data-discount-badge=""[^>]*>[^<]*</g);
    expect(badges).toHaveLength(3);
    for (const badge of badges ?? []) {
      // Large, bold, tabular, high contrast (accent fill), square corners.
      for (const cls of [
        "text-lg",
        "sm:text-xl",
        "font-bold",
        "tabular-nums",
        "bg-primary",
        "text-primary-foreground",
        "rounded-(--radius)",
      ])
        expect(badge).toContain(cls);
      // Left to right in every locale, so RTL never prints "%35-".
      expect(badge).toContain('dir="ltr"');
      expect(badge).toMatch(/>-\d{1,2}%<$/);
    }
  });

  test("unverified cards show no percentage, only the compact price", () => {
    expect(lines["gemini-3-pro"]).toBe("$2.50 / M");
    expect(lines["gpt-image-2"]).toBe("$40.00 / M");
    expect(lines["flux-2-pro"]).toBe("$0.04 / img");
    expect(lines["search-agent-2"]).toBe("$0.20 / call");
    expect(lines["kling-v3"]).toBe("$0.30 / s");
    // An official price equal to ours is not a discount.
    expect(lines["deepseek-v4"]).toBe("$2.00 / M");
    for (const name of [
      "gemini-3-pro",
      "gpt-image-2",
      "flux-2-pro",
      "search-agent-2",
      "kling-v3",
      "deepseek-v4",
    ]) {
      expect(lines[name]).not.toContain("%");
      expect(lines[name]).not.toContain("official");
      expect(lines[name]).toMatch(/^\$\d+\.\d{2} \/ (M|img|call|s)$/);
    }
    // Three badges in the whole section, one per verified model.
    expect(plain(html).match(/-\d+%/g) ?? []).toHaveLength(3);
  });

  test("no verbose unit copy and no struck price on any card, en or zh-CN", () => {
    for (const source of [html, zhHtml]) {
      const text = plain(source);
      for (const verbose of [
        "100 万 token",
        "输入 / 输出",
        "1M tokens",
        "per 1M",
        "(in / out)",
        "input / output",
        "/ image",
        "/ request",
        "/ second",
        "次请求",
      ])
        expect(text).not.toContain(verbose);
      expect(source).not.toMatch(/<s[ >]/);
      expect(source).not.toContain("line-through");
    }
    const zh = priceLines(zhHtml);
    expect(zh["claude-opus-5"]).toBe("-35% 对比官方价");
    expect(zh["doubao-seedream-5-5-261028"]).toBe("-25% 对比官方价");
    expect(zh["gemini-3-pro"]).toBe("$2.50 / M");
    expect(zh["flux-2-pro"]).toBe("$0.04 / 张");
    expect(zh["search-agent-2"]).toBe("$0.20 / 次");
    expect(zh["kling-v3"]).toBe("$0.30 / 秒");
  });

  test("the verified cards are on the first screen of each row", () => {
    const order = Object.keys(lines);
    expect(order.slice(0, 2)).toEqual(["claude-opus-5", "gpt-6"]);
    // Row two still opens video then image (v2.4): the verified image model
    // is the first image card, ahead of the unverified ones.
    const mediaRow = html.slice(html.indexOf('data-showcase="media"'));
    expect(Object.keys(priceLines(mediaRow)).slice(0, 2)).toEqual([
      "kling-v3",
      "doubao-seedream-5-5-261028",
    ]);
  });

  test("still three lines per card, nothing under 12px, no uppercase or wide tracking", () => {
    const cards = html.split('data-card-lines=""').slice(1);
    for (const card of cards) {
      const body = card.slice(0, card.indexOf("</a>"));
      expect(body.match(/data-card-line="(\w+)"/g)).toEqual([
        'data-card-line="name"',
        'data-card-line="price"',
        'data-card-line="tag"',
      ]);
      // The price line this sprint owns: token sizes only, square corners.
      const price = body.slice(
        body.indexOf('data-card-line="price"'),
        body.indexOf('data-card-line="tag"'),
      );
      expect(price).not.toMatch(/text-\[\d/);
      expect(price).not.toMatch(/text-(2xs|3xs)\b/);
      expect(price).not.toMatch(/\buppercase\b/);
      expect(price).not.toMatch(/tracking-(wide|wider|widest|\[)/);
      expect(price).not.toMatch(/rounded-(sm|md|lg|xl|full)\b/);
      expect(price).toMatch(/text-(sm|base|lg)/);
    }
  });

  test("hydration parity with badges and compact prices on screen", () => {
    expectHydrationParity(<ModelGallerySection />, catalogState());
  });
});
