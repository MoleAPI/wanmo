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
import {
  BrandLockup,
  CompanyName,
  LOGO_INK_RATIO,
} from "@/components/elements/brand/brand";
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

  test("Save X% only on verified provider_official models", () => {
    // claude-opus-5 ($3/$15 vs $5/$25) and deepseek-v4 ($0.3/$1.2 vs $0.5/$2).
    expect(html.match(/Save 40%/g) ?? []).toHaveLength(2);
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

  test("the lockup sizes the wordmark to the mark's ink height", () => {
    const html = renderToString(<BrandLockup size={28} />);
    expect(html).toContain("width:28px;height:28px");
    expect(html).toContain(`height:calc(28px * ${LOGO_INK_RATIO})`);
    const css = renderToString(<BrandLockup size="var(--wanmo-mark)" />);
    expect(css).toContain(`height:calc(var(--wanmo-mark) * ${LOGO_INK_RATIO})`);
  });
});
