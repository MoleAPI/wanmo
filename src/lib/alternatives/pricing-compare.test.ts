import { env } from "@/lib/config/env";
import { describe, expect, test } from "bun:test";
import { buildAlternativeGraph } from "./json-ld";
import {
  ALTERNATIVE_PAGES,
  COMPETITOR_RECORDS,
  PROVIDERS,
  alternativeTitle,
  getAlternativePage,
  openrouterMigrationTabs,
} from "./pages";
import {
  COMPETITOR_MAX_AGE_MS,
  DAY_MS,
  DEFAULT_WORKLOAD,
  SNAPSHOT_MAX_AGE_MS,
  computeDiffPercent,
  computeWorkloadComparison,
  computeWorkloadCost,
  describeDiff,
  evaluateComparisonState,
  formatDiffPct,
  isCompetitorFresh,
  isSnapshotFresh,
  type ComparisonContext,
  type CompetitorSide,
  type WanmoSide,
} from "./pricing-compare";
import {
  ALTERNATIVE_LINK_ROUTES,
  ALTERNATIVE_SLUGS,
  ALTERNATIVES_CHECKED_AT,
  type AltLocale,
  type PriceQuote,
  type PriceUnit,
  type Workload,
} from "./types";

/*
 * Every number in this file is synthetic test input (spec 08 section 3.3,
 * "minimum check samples"). None of them is a quote from any provider.
 */

const NOW = Date.UTC(2026, 10, 30, 12);
const CHECKED = "2026-11-30";

const tokens = (input: number, output: number): PriceQuote => ({
  unit: "usd_per_million_tokens",
  currency: "USD",
  rates: { input, output },
});
const fixed = (unit: PriceUnit, value: number): PriceQuote => ({
  unit,
  currency: "USD",
  rates: { fixed: value },
});

const ONE_M_IN: Workload = { ...DEFAULT_WORKLOAD, outputTokens: 0 };

const context = (over: Partial<ComparisonContext> = {}): ComparisonContext => ({
  catalogStatus: "ready",
  snapshotReadAt: NOW - 60_000,
  now: NOW,
  ...over,
});
const wanmo = (quote: PriceQuote | null, over: Partial<WanmoSide> = {}) => ({
  supported: true,
  quote,
  settingsKey: "model-a",
  ...over,
});
const competitor = (
  quote: PriceQuote | null,
  over: Partial<CompetitorSide> = {},
): CompetitorSide => ({
  id: "other",
  supported: true,
  quote,
  settingsKey: "model-a",
  comparability: "comparable",
  checkedAt: CHECKED,
  ...over,
});

const compare = (
  wanmoQuote: PriceQuote | null,
  other: CompetitorSide,
  over: Partial<ComparisonContext> = {},
  workload: Workload = ONE_M_IN,
) =>
  computeWorkloadComparison({
    context: context(over),
    workload,
    wanmo: wanmo(wanmoQuote),
    competitors: [other],
  });

describe("workload cost", () => {
  test("LLM default: 1M input + 0.25M output", () => {
    expect(DEFAULT_WORKLOAD.inputTokens).toBe(1_000_000);
    expect(DEFAULT_WORKLOAD.outputTokens).toBe(250_000);
    // (1M / 1e6) * 2 + (0.25M / 1e6) * 8 = 2 + 2
    expect(computeWorkloadCost(tokens(2, 8), DEFAULT_WORKLOAD)).toBe(4);
  });

  test("per-second multiplies by seconds: 0.2 x 5 s = 1", () => {
    const workload = { ...DEFAULT_WORKLOAD, seconds: 5, calls: 1 };
    expect(
      computeWorkloadCost(fixed("usd_per_second", 0.2), workload),
    ).toBeCloseTo(1, 12);
  });

  test("fixed per-call is never multiplied by seconds: 1 x 1 call = 1", () => {
    const workload = { ...DEFAULT_WORKLOAD, seconds: 5, calls: 1 };
    expect(computeWorkloadCost(fixed("usd_per_call", 1), workload)).toBe(1);
    // Ten times the duration changes nothing for a per-call price.
    expect(
      computeWorkloadCost(fixed("usd_per_call", 1), {
        ...workload,
        seconds: 50,
      }),
    ).toBe(1);
  });

  test("per-image multiplies by images only", () => {
    const workload = { ...DEFAULT_WORKLOAD, images: 4, calls: 9, seconds: 9 };
    expect(computeWorkloadCost(fixed("usd_per_image", 0.5), workload)).toBe(2);
  });

  test("negative, NaN and infinite rates are rejected", () => {
    for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(computeWorkloadCost(tokens(bad, 1), DEFAULT_WORKLOAD)).toBeNull();
      expect(computeWorkloadCost(tokens(1, bad), DEFAULT_WORKLOAD)).toBeNull();
      expect(
        computeWorkloadCost(fixed("usd_per_image", bad), DEFAULT_WORKLOAD),
      ).toBeNull();
    }
  });

  test("negative, NaN and infinite quantities are rejected", () => {
    for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(
        computeWorkloadCost(tokens(1, 1), {
          ...DEFAULT_WORKLOAD,
          inputTokens: bad,
        }),
      ).toBeNull();
      expect(
        computeWorkloadCost(fixed("usd_per_second", 1), {
          ...DEFAULT_WORKLOAD,
          seconds: bad,
        }),
      ).toBeNull();
    }
  });

  test("an unknown unit, a missing rate and a missing quote are rejected", () => {
    const unknown = {
      unit: "usd_per_gpu_hour",
      currency: "USD",
      rates: { fixed: 1 },
    } as unknown as PriceQuote;
    expect(computeWorkloadCost(unknown, DEFAULT_WORKLOAD)).toBeNull();
    expect(
      computeWorkloadCost(
        {
          unit: "usd_per_million_tokens",
          currency: "USD",
          rates: { input: 1 },
        },
        DEFAULT_WORKLOAD,
      ),
    ).toBeNull();
    expect(computeWorkloadCost(null, DEFAULT_WORKLOAD)).toBeNull();
  });
});

describe("difference percentage", () => {
  test("competitor 2 vs Wanmo 1 is 50% lower (-50%)", () => {
    const diff = computeDiffPercent(2, 1);
    expect(diff).toBe(50);
    expect(describeDiff(diff)).toEqual({
      direction: "lower",
      pct: 50,
      signedPct: -50,
    });
  });

  test("competitor 1 vs Wanmo 2 is 100% higher (+100%), stated as such", () => {
    const diff = computeDiffPercent(1, 2);
    expect(diff).toBe(-100);
    expect(describeDiff(diff)).toEqual({
      direction: "higher",
      pct: 100,
      signedPct: 100,
    });
  });

  test("competitor 0 gives no percentage, never Infinity or NaN", () => {
    expect(computeDiffPercent(0, 1)).toBeNull();
    expect(computeDiffPercent(0, 0)).toBeNull();
    expect(describeDiff(null)).toBeNull();
  });

  test("invalid costs give no percentage", () => {
    for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY, null]) {
      expect(computeDiffPercent(bad, 1)).toBeNull();
      expect(computeDiffPercent(1, bad)).toBeNull();
    }
  });

  test("equal costs are 'equal', and a small difference is not rounded away", () => {
    expect(describeDiff(computeDiffPercent(3, 3))?.direction).toBe("equal");
    expect(formatDiffPct(0.4)).toBe("0.4%");
    expect(formatDiffPct(50)).toBe("50%");
    expect(formatDiffPct(33.333)).toBe("33%");
  });
});

describe("freshness", () => {
  test("a competitor line is fresh for seven days, stale after", () => {
    const checked = Date.UTC(2026, 10, 30);
    expect(isCompetitorFresh(CHECKED, checked)).toBe(true);
    expect(isCompetitorFresh(CHECKED, checked + COMPETITOR_MAX_AGE_MS)).toBe(
      true,
    );
    expect(
      isCompetitorFresh(CHECKED, checked + COMPETITOR_MAX_AGE_MS + 1),
    ).toBe(false);
  });

  test("a missing, unreadable or future check date is not fresh", () => {
    expect(isCompetitorFresh(null, NOW)).toBe(false);
    expect(isCompetitorFresh("not a date", NOW)).toBe(false);
    expect(isCompetitorFresh("2026-12-20", NOW)).toBe(false);
  });

  test("a catalog snapshot is fresh for 24 hours, stale after", () => {
    expect(isSnapshotFresh(NOW - SNAPSHOT_MAX_AGE_MS, NOW)).toBe(true);
    expect(isSnapshotFresh(NOW - SNAPSHOT_MAX_AGE_MS - 1, NOW)).toBe(false);
    expect(isSnapshotFresh(null, NOW)).toBe(false);
    expect(isSnapshotFresh(0, NOW)).toBe(false);
  });
});

describe("comparison states", () => {
  const state = (
    other: CompetitorSide,
    over: Partial<ComparisonContext> = {},
    side: WanmoSide | null = wanmo(tokens(1, 1)),
  ) => evaluateComparisonState(context(over), side, other);

  test("comparable: fresh, same unit, same settings, same currency", () => {
    expect(state(competitor(tokens(2, 2)))).toBe("comparable");
  });

  test("loading and error come from the catalog read", () => {
    const other = competitor(tokens(2, 2));
    expect(state(other, { catalogStatus: "loading" })).toBe("loading");
    expect(state(other, { catalogStatus: "error" })).toBe("error");
  });

  test("unsupported: either side does not offer the model", () => {
    expect(state(competitor(tokens(2, 2), { supported: false }))).toBe(
      "unsupported",
    );
    expect(state(competitor(tokens(2, 2)), {}, null)).toBe("unsupported");
  });

  test("missing: no price, or a line flagged unavailable", () => {
    expect(state(competitor(null))).toBe("missing");
    expect(state(competitor(tokens(2, 2)), {}, wanmo(null))).toBe("missing");
    expect(
      state(competitor(tokens(2, 2), { comparability: "unavailable" })),
    ).toBe("missing");
  });

  test("stale: competitor older than 7 days or snapshot older than 24 h", () => {
    expect(state(competitor(tokens(2, 2), { checkedAt: "2026-11-20" }))).toBe(
      "stale",
    );
    expect(
      state(competitor(tokens(2, 2)), { snapshotReadAt: NOW - 2 * DAY_MS }),
    ).toBe("stale");
  });

  test("not comparable: unit, settings or currency differ, or an estimate", () => {
    expect(state(competitor(fixed("usd_per_image", 2)))).toBe("non_comparable");
    expect(state(competitor(tokens(2, 2), { settingsKey: "model-b" }))).toBe(
      "non_comparable",
    );
    expect(
      state(competitor(tokens(2, 2), { comparability: "estimated" })),
    ).toBe("non_comparable");
    expect(
      state(
        competitor({
          ...tokens(2, 2),
          currency: "EUR",
        } as unknown as PriceQuote),
      ),
    ).toBe("non_comparable");
  });
});

describe("workload comparison", () => {
  test("comparable pair: diff, headline and a zero-baseline two-bar chart", () => {
    const result = compare(tokens(1, 1), competitor(tokens(2, 2)));
    expect(result.catalog).toBe("ready");
    expect(result.wanmoCost).toBe(1);
    expect(result.rows[0]).toMatchObject({
      state: "comparable",
      cost: 2,
      diffPct: 50,
    });
    expect(result.headline).toMatchObject({
      direction: "lower",
      pct: 50,
      against: "other",
    });
    expect(result.chart).toEqual({
      unit: "usd_per_million_tokens",
      bars: [
        { id: "wanmo", cost: 1, ratio: 0.5 },
        { id: "other", cost: 2, ratio: 1 },
      ],
    });
  });

  test("Wanmo more expensive: an honest 'higher' headline", () => {
    const result = compare(tokens(2, 2), competitor(tokens(1, 1)));
    expect(result.rows[0].diffPct).toBe(-100);
    expect(result.headline).toMatchObject({ direction: "higher", pct: 100 });
    expect(result.chart?.bars).toEqual([
      { id: "wanmo", cost: 2, ratio: 1 },
      { id: "other", cost: 1, ratio: 0.5 },
    ]);
  });

  test("competitor cost 0: no percentage and no headline", () => {
    const result = compare(tokens(1, 1), competitor(tokens(0, 0)));
    expect(result.rows[0]).toMatchObject({
      state: "comparable",
      cost: 0,
      diffPct: null,
      diff: null,
    });
    expect(result.headline).toBeNull();
  });

  const noConclusion = (result: ReturnType<typeof compare>) => {
    expect(result.rows[0].diffPct).toBeNull();
    expect(result.rows[0].diff).toBeNull();
    expect(result.headline).toBeNull();
    expect(result.chart).toBeNull();
  };

  test("missing price: no diff, no headline, no bars", () => {
    const result = compare(tokens(1, 1), competitor(null));
    expect(result.rows[0].state).toBe("missing");
    noConclusion(result);
    const noWanmo = compare(null, competitor(tokens(2, 2)));
    expect(noWanmo.rows[0].state).toBe("missing");
    expect(noWanmo.wanmoCost).toBeNull();
    noConclusion(noWanmo);
  });

  test("stale competitor (> 7 days): kept as history, out of diff and bars", () => {
    const result = compare(
      tokens(1, 1),
      competitor(tokens(2, 2), { checkedAt: "2026-11-22" }),
    );
    expect(result.rows[0]).toMatchObject({ state: "stale", cost: 2 });
    noConclusion(result);
  });

  test("stale snapshot (> 24 h): the Wanmo number is withdrawn", () => {
    const result = compare(tokens(1, 1), competitor(tokens(2, 2)), {
      snapshotReadAt: NOW - SNAPSHOT_MAX_AGE_MS - 1,
    });
    expect(result.catalog).toBe("stale");
    expect(result.wanmoCost).toBeNull();
    expect(result.rows[0].state).toBe("stale");
    noConclusion(result);
  });

  test("unit mismatch: no diff, and units never share a chart", () => {
    const result = compare(tokens(1, 1), competitor(fixed("usd_per_image", 2)));
    expect(result.rows[0].state).toBe("non_comparable");
    noConclusion(result);
  });

  test("setting mismatch: no diff", () => {
    const result = compare(
      tokens(1, 1),
      competitor(tokens(2, 2), { settingsKey: "model-a@1024" }),
    );
    expect(result.rows[0].state).toBe("non_comparable");
    noConclusion(result);
  });

  test("an invalid rate turns a comparable line into not comparable", () => {
    const result = compare(tokens(1, 1), competitor(tokens(-2, 2)));
    expect(result.rows[0]).toMatchObject({
      state: "non_comparable",
      cost: null,
    });
    noConclusion(result);
  });

  test("error state hides the savings headline, keeps the last snapshot as history", () => {
    const result = compare(tokens(1, 1), competitor(tokens(2, 2)), {
      catalogStatus: "error",
    });
    expect(result.catalog).toBe("error");
    expect(result.rows[0].state).toBe("error");
    expect(result.wanmoCost).toBe(1);
    expect(result.historical).toBe(true);
    noConclusion(result);
  });

  test("error with a snapshot past 24 h: nothing is shown", () => {
    const result = compare(tokens(1, 1), competitor(tokens(2, 2)), {
      catalogStatus: "error",
      snapshotReadAt: NOW - 2 * DAY_MS,
    });
    expect(result.wanmoCost).toBeNull();
    expect(result.historical).toBe(false);
    noConclusion(result);
  });

  test("loading: no numbers at all", () => {
    const result = compare(tokens(1, 1), competitor(tokens(2, 2)), {
      catalogStatus: "loading",
      snapshotReadAt: null,
    });
    expect(result.catalog).toBe("loading");
    expect(result.wanmoCost).toBeNull();
    noConclusion(result);
  });

  test("bars need two comparable providers; a lone Wanmo price draws none", () => {
    const result = computeWorkloadComparison({
      context: context(),
      workload: ONE_M_IN,
      wanmo: wanmo(tokens(1, 1)),
      competitors: [
        competitor(null, { id: "a" }),
        competitor(tokens(4, 4), { id: "b", comparability: "estimated" }),
      ],
    });
    expect(result.wanmoCost).toBe(1);
    expect(result.chart).toBeNull();
    expect(result.headline).toBeNull();
  });

  test("only comparable lines enter the chart, on one scale", () => {
    const result = computeWorkloadComparison({
      context: context(),
      workload: ONE_M_IN,
      wanmo: wanmo(tokens(1, 1)),
      competitors: [
        competitor(null, { id: "missing" }),
        competitor(tokens(4, 4), { id: "listed" }),
      ],
    });
    expect(result.chart?.bars).toEqual([
      { id: "wanmo", cost: 1, ratio: 0.25 },
      { id: "listed", cost: 4, ratio: 1 },
    ]);
    expect(result.headline?.against).toBe("listed");
  });
});

describe("competitor records", () => {
  test("every record carries its official source, date and an explicit non-price", () => {
    for (const slug of ALTERNATIVE_SLUGS) {
      const record = COMPETITOR_RECORDS[slug];
      expect(record.source_url).toMatch(/^https:\/\//);
      expect(record.checked_at).toBe(ALTERNATIVES_CHECKED_AT);
      expect(record.checked_at).toBe("2026-11-30");
      // Nothing has been verified line by line, so nothing is a number.
      expect(record.competitorPrice).toBeNull();
      expect(record.comparability).toBe("unavailable");
      for (const locale of ["en", "zh-CN"] as const) {
        expect(record.eligibility[locale].length).toBeGreaterThan(0);
        expect(record.fees[locale].length).toBeGreaterThan(0);
        expect(record.reason[locale].length).toBeGreaterThan(0);
      }
    }
    expect(COMPETITOR_RECORDS["openrouter-alternative"].source_url).toBe(
      "https://openrouter.ai/pricing",
    );
    expect(COMPETITOR_RECORDS["fal-ai-alternative"].source_url).toBe(
      "https://fal.ai/pricing",
    );
    expect(COMPETITOR_RECORDS["replicate-alternative"].source_url).toBe(
      "https://replicate.com/pricing",
    );
    expect(PROVIDERS.anthropic.sourceUrl).toBe(
      "https://platform.claude.com/docs/en/about-claude/pricing",
    );
  });

  test("an unavailable record can never produce a diff", () => {
    const record = COMPETITOR_RECORDS["openrouter-alternative"];
    const result = compare(
      tokens(1, 1),
      competitor(null, {
        comparability: record.comparability,
        checkedAt: record.checked_at,
      }),
    );
    expect(result.rows[0].state).toBe("missing");
    expect(result.headline).toBeNull();
    expect(result.chart).toBeNull();
  });
});

const LOCALES: AltLocale[] = ["en", "zh-CN"];
const pages = ALTERNATIVE_SLUGS.flatMap((slug) =>
  LOCALES.map((locale) => ({
    slug,
    locale,
    content: ALTERNATIVE_PAGES[slug].content(locale),
  })),
);

describe("page content", () => {
  test("three P0 slugs resolve, anything else does not", () => {
    expect([...ALTERNATIVE_SLUGS]).toEqual([
      "openrouter-alternative",
      "fal-ai-alternative",
      "replicate-alternative",
    ]);
    expect(getAlternativePage("openrouter-alternative")?.priceMode).toBe("llm");
    expect(getAlternativePage("anthropic-api-alternative")).toBeNull();
    expect(getAlternativePage("__proto__")).toBeNull();
  });

  test("H1 and title are the spec's, with the brand suffix", () => {
    const h1 = (slug: (typeof ALTERNATIVE_SLUGS)[number], locale: AltLocale) =>
      ALTERNATIVE_PAGES[slug].content(locale).h1;
    expect(h1("openrouter-alternative", "en")).toBe(
      "OpenRouter Alternative: Models, Costs and Migration",
    );
    expect(h1("openrouter-alternative", "zh-CN")).toBe(
      "OpenRouter 替代方案：比较模型、费用与迁移",
    );
    expect(h1("fal-ai-alternative", "en")).toBe(
      "fal.ai Alternative: Image and Video APIs Compared",
    );
    expect(h1("fal-ai-alternative", "zh-CN")).toBe(
      "fal.ai 替代方案：图片与视频 API 对比",
    );
    expect(h1("replicate-alternative", "en")).toBe(
      "Replicate Alternative: Hosted APIs or Custom Deployments",
    );
    expect(h1("replicate-alternative", "zh-CN")).toBe(
      "Replicate 替代方案：托管模型还是自定义部署",
    );
    for (const page of pages)
      expect(alternativeTitle(page.content)).toBe(
        `${page.content.h1} | ${env.appName}`,
      );
  });

  test("meta descriptions are the spec's", () => {
    const description = (
      slug: (typeof ALTERNATIVE_SLUGS)[number],
      locale: AltLocale,
    ) => ALTERNATIVE_PAGES[slug].content(locale).description;
    expect(description("openrouter-alternative", "en")).toBe(
      `Compare model access, pricing and protocol differences across ${env.appName}, OpenRouter and related APIs. Check sources and migration limits before testing one request.`,
    );
    expect(description("fal-ai-alternative", "zh-CN")).toBe(
      `用相同模型与生成设置比较媒体 API 的价格、效果和迁移流程。查看 fal.ai 官方价源、${env.appName} 目录报价，以及仍适合保留原平台的场景。`,
    );
    expect(description("replicate-alternative", "en")).toBe(
      `Separate output-based and runtime billing, compare shared models and review migration work. Inspect original outputs, dated sources and current ${env.appName} prices.`,
    );
  });

  test("6 to 8 FAQ entries per page, same count in both languages", () => {
    for (const slug of ALTERNATIVE_SLUGS) {
      const en = ALTERNATIVE_PAGES[slug].content("en").faq;
      const zh = ALTERNATIVE_PAGES[slug].content("zh-CN").faq;
      expect(en.length).toBeGreaterThanOrEqual(6);
      expect(en.length).toBeLessThanOrEqual(8);
      expect(zh.length).toBe(en.length);
      expect(new Set(en.map((entry) => entry.question)).size).toBe(en.length);
    }
  });

  test("every internal link is a live route, and media rows reach /ai-image and /ai-video", () => {
    const allowed: readonly string[] = ALTERNATIVE_LINK_ROUTES;
    for (const { content } of pages) {
      const hrefs = [
        ...content.reasons.cards.map((card) => card.href),
        ...content.strengths.cards.map((card) => card.evidenceHref),
        ...content.teams.rows.map((row) => row.href),
      ];
      for (const href of hrefs) expect(allowed).toContain(href);
      expect(JSON.stringify(content)).not.toContain("/create");
      // Wave-3B: an image or video team row links to its landing page.
      for (const row of content.teams.rows) {
        if (row.icon === "image") expect(row.href).toBe("/ai-image");
        if (row.icon === "video") expect(row.href).toBe("/ai-video");
      }
    }
    const linked = new Set(
      pages.flatMap(({ content }) => content.teams.rows.map((row) => row.href)),
    );
    expect(linked.has("/ai-image")).toBe(true);
    expect(linked.has("/ai-video")).toBe(true);
  });

  test("four teams, three reasons, a keep-the-competitor card, four matrix providers", () => {
    for (const { content, slug } of pages) {
      expect(content.teams.rows).toHaveLength(4);
      expect(content.reasons.cards).toHaveLength(3);
      expect(content.reasons.keep.length).toBeGreaterThanOrEqual(3);
      expect(content.reasons.keepTitle).toContain(content.competitor);
      expect(content.matrix.rows).toHaveLength(4);
      expect(content.matrix.rows[0].provider).toBe("wanmo");
      expect(content.matrix.rows.map((row) => row.provider)).toContain(
        ALTERNATIVE_PAGES[slug].competitor,
      );
    }
  });

  test("cells are short: no paragraph runs past three sentences", () => {
    const sentences = (text: string) =>
      text.split(/[.!?。！？](?:\s|$)/).filter((part) => part.trim()).length;
    for (const { content } of pages) {
      const texts = [
        content.lead,
        ...content.faq.map((entry) => entry.answer),
        ...content.reasons.cards.flatMap((card) => [card.claim, card.limit]),
        ...content.strengths.cards.flatMap((card) => [card.scope, card.limit]),
        ...content.teams.rows.flatMap((row) => [row.job, row.fit, row.keep]),
      ];
      for (const text of texts) expect(sentences(text)).toBeLessThanOrEqual(3);
      for (const card of content.reasons.cards)
        expect(card.claim.length).toBeLessThanOrEqual(70);
    }
  });

  test("copy avoids the design charter's cliche list and unprovable superlatives", () => {
    const banned =
      /seamless|empower|unlock|supercharge|cutting-edge|next-gen|revolution|effortless|world-class|game.chang|leverage|elevate|robust|\bbest\b|\bcheapest\b|unlimited|zero.fail|完美适配|赋能|一站式|无缝|极致|全方位|革命性|颠覆|重新定义|零错误|助力|打造|全链路|生产级|企业级|轻松|只需|最低价|最便宜|无限/i;
    for (const { content, slug, locale } of pages) {
      // "Enterprise" is a real route label, not a quality claim.
      const text = JSON.stringify(content).replaceAll("企业服务", "");
      expect([slug, locale, text.match(banned)?.[0]]).toEqual([
        slug,
        locale,
        undefined,
      ]);
    }
  });

  test("diagrams fit the 1200x480 canvas and every edge joins two nodes", () => {
    for (const { content } of pages) {
      const { nodes, edges } = content.architecture;
      const ids = new Set(nodes.map((node) => node.id));
      expect(ids.size).toBe(nodes.length);
      for (const node of nodes) {
        expect(node.x).toBeGreaterThanOrEqual(0);
        expect(node.x + node.w).toBeLessThanOrEqual(1200);
        expect(node.y + 84).toBeLessThanOrEqual(480);
      }
      for (const edge of edges) {
        expect(ids.has(edge.from)).toBe(true);
        expect(ids.has(edge.to)).toBe(true);
      }
      // Both line styles are in use, so the legend describes something real.
      expect(edges.some((edge) => edge.verified)).toBe(true);
      expect(edges.some((edge) => !edge.verified)).toBe(true);
      expect(content.architecture.svgTitle.length).toBeGreaterThan(0);
      expect(content.architecture.svgDesc.length).toBeGreaterThan(40);
    }
  });

  test("fal.ai and Replicate get a workflow diff, never a base URL swap", () => {
    for (const slug of ["fal-ai-alternative", "replicate-alternative"] as const)
      for (const locale of LOCALES) {
        const { migration } = ALTERNATIVE_PAGES[slug].content(locale);
        expect(migration.workflow?.before).toHaveLength(3);
        expect(migration.workflow?.after).toHaveLength(4);
        expect(migration.mapping?.length).toBeGreaterThanOrEqual(5);
        expect(migration.rollback.length).toBeGreaterThanOrEqual(3);
      }
    expect(
      ALTERNATIVE_PAGES["openrouter-alternative"].content("en").migration
        .workflow,
    ).toBeUndefined();
  });

  test("the OpenRouter diff swaps base URL, key and model, and copies a full program", () => {
    const tabs = openrouterMigrationTabs({
      baseUrl: "https://api.test.invalid/v1",
      keyVar: "WANMO_API_KEY",
    });
    expect(tabs.map((tab) => tab.id)).toEqual(["node", "python", "curl"]);
    for (const tab of tabs) {
      const removed = tab.lines.filter((line) => line.kind === "del");
      const added = tab.lines.filter((line) => line.kind === "add");
      expect(removed.length).toBe(added.length);
      expect(removed.map((line) => line.text).join("\n")).toContain(
        "openrouter.ai/api/v1",
      );
      expect(added.map((line) => line.text).join("\n")).toContain(
        "https://api.test.invalid/v1",
      );
      expect(tab.after).toContain("WANMO_API_KEY");
      expect(tab.after).toContain("WANMO_MODEL_ID");
      // The copied program never carries the other service's key or host.
      expect(tab.after).not.toMatch(/openrouter/i);
      expect(tab.runtime.length).toBeGreaterThan(0);
    }
  });
});

describe("JSON-LD @graph", () => {
  const graphFor = (page: (typeof pages)[number]) =>
    buildAlternativeGraph({
      locale: page.locale,
      path: `/${page.locale}/alternatives/${page.slug}`,
      homePath: `/${page.locale}`,
      homeName: page.locale === "en" ? "Home" : "首页",
      name: page.content.breadcrumb,
      softwareDescription: "A description of the product.",
      faq: page.content.faq,
    });

  test("exactly FAQPage, BreadcrumbList and SoftwareApplication, with unique ids", () => {
    for (const page of pages) {
      const graph = graphFor(page);
      expect(graph["@context"]).toBe("https://schema.org");
      expect(graph["@graph"].map((node) => node["@type"])).toEqual([
        "FAQPage",
        "BreadcrumbList",
        "SoftwareApplication",
      ]);
      const ids = graph["@graph"].map((node) => node["@id"]);
      expect(new Set(ids).size).toBe(3);
    }
  });

  test("FAQPage holds every visible question and answer, in order", () => {
    for (const page of pages) {
      const faq = graphFor(page)["@graph"][0] as {
        inLanguage: string;
        mainEntity: {
          "@type": string;
          name: string;
          acceptedAnswer: { "@type": string; text: string };
        }[];
      };
      expect(faq.inLanguage).toBe(page.locale);
      expect(faq.mainEntity).toHaveLength(page.content.faq.length);
      expect(
        faq.mainEntity.map((entry) => ({
          question: entry.name,
          answer: entry.acceptedAnswer.text,
        })),
      ).toEqual(page.content.faq);
    }
  });

  test("breadcrumb is Home -> this page, on the real origin", () => {
    const page = pages.find(
      (entry) =>
        entry.slug === "fal-ai-alternative" && entry.locale === "zh-CN",
    )!;
    const crumbs = graphFor(page)["@graph"][1] as {
      itemListElement: { position: number; name: string; item: string }[];
    };
    expect(crumbs.itemListElement).toEqual([
      {
        "@type": "ListItem",
        position: 1,
        name: "首页",
        item: `${env.siteOrigin}/zh-CN`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "fal.ai 替代方案",
        item: `${env.siteOrigin}/zh-CN/alternatives/fal-ai-alternative`,
      },
    ] as never);
  });

  test("the software entity is this product, with no offer, rating or review", () => {
    for (const page of pages) {
      const software = graphFor(page)["@graph"][2];
      expect(software.name).toBe(env.appName);
      expect(software.name).not.toBe(page.content.competitor);
      expect(software.url).toBe(`${env.siteOrigin}/`);
      expect(software["@id"]).toBe(`${env.siteOrigin}/#software`);
      for (const key of ["offers", "aggregateRating", "review", "price"])
        expect(software).not.toHaveProperty(key);
      const json = JSON.stringify(graphFor(page));
      expect(json).not.toMatch(/aggregateRating|"review"|"offers"|"price"/);
    }
  });

  test("no placeholder domain anywhere, every URL on the site origin", () => {
    for (const page of pages) {
      const json = JSON.stringify(graphFor(page));
      expect(json).not.toContain("example.invalid");
      expect(json).not.toContain("example.com");
      const urls = json.match(/https?:\/\/[^"\\]+/g) ?? [];
      for (const url of urls.filter((u) => !u.startsWith("https://schema.org")))
        expect(url.startsWith(env.siteOrigin)).toBe(true);
    }
    expect(env.siteOrigin).not.toContain("example");
  });
});
