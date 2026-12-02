import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildReceiptPool,
  formatReceiptUsd,
  priceReceiptRow,
  RECEIPT_CLIENTS,
  RECEIPT_VISIBLE,
  receiptSummary,
  receiptWindow,
  type ReceiptClient,
  type ReceiptRow,
} from "./call-receipt";
import type { GalleryModel } from "./model-gallery";

const model = (over: Partial<GalleryModel>): GalleryModel => ({
  model_name: "x",
  vendor: "OpenAI",
  vendor_id: 1,
  type: "text",
  tags: [],
  release_ts: 0,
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

/** A model priced through a public offer, optionally with a comparison. */
const offered = (
  name: string,
  vendor: string,
  rates: { input: number; output: number },
  comparison?: {
    kind: string;
    input: number;
    output: number;
    source_url?: string;
    source_checked_at?: string;
  },
  release_ts = 1,
): GalleryModel =>
  model({
    model_name: name,
    vendor,
    release_ts,
    input_price: rates.input,
    output_price: rates.output,
    public_price: {
      tier: "default",
      ratio: 1,
      unit: "usd_per_million_tokens",
      rates,
      ...(comparison && {
        comparison: {
          kind: comparison.kind,
          rates: { input: comparison.input, output: comparison.output },
          source_url: comparison.source_url,
          source_checked_at: comparison.source_checked_at,
        },
      }),
    } as GalleryModel["public_price"],
  });

const OFFICIAL = {
  kind: "provider_official",
  source_url: "https://example.com/pricing",
  source_checked_at: "2026-11-01",
};

const CLIENT: ReceiptClient = {
  name: "Claude Code",
  vendors: ["anthropic"],
  input: 10_000,
  output: 2_000,
};

describe("v2.4 §4 receipt: one row is priced from the live public rate", () => {
  test("paid = tokens x public rate per million", () => {
    const row = priceReceiptRow(
      CLIENT,
      offered("claude-opus-5", "Anthropic", { input: 3, output: 15 }),
    );
    // 10k x $3/M + 2k x $15/M = $0.03 + $0.03
    expect(row.paid).toBe(0.06);
    expect(row.official).toBeNull();
    expect(row).toMatchObject({
      client: "Claude Code",
      modelName: "claude-opus-5",
      input: 10_000,
      output: 2_000,
    });
  });

  test("a verified provider_official list price above ours is struck through", () => {
    const row = priceReceiptRow(
      CLIENT,
      offered(
        "claude-opus-5",
        "Anthropic",
        { input: 3, output: 15 },
        { ...OFFICIAL, input: 5, output: 25 },
      ),
    );
    expect(row.paid).toBe(0.06);
    // 10k x $5/M + 2k x $25/M
    expect(row.official).toBe(0.1);
  });

  test("never invented: no https source, no timestamp, our own baseline or a cheaper provider", () => {
    const cases: GalleryModel[] = [
      offered(
        "a",
        "Anthropic",
        { input: 3, output: 15 },
        { ...OFFICIAL, source_url: "http://example.com", input: 5, output: 25 },
      ),
      offered(
        "b",
        "Anthropic",
        { input: 3, output: 15 },
        { ...OFFICIAL, source_checked_at: undefined, input: 5, output: 25 },
      ),
      offered(
        "c",
        "Anthropic",
        { input: 3, output: 15 },
        { ...OFFICIAL, kind: "wanmo_standard", input: 5, output: 25 },
      ),
      // The provider's list is CHEAPER overall than ours: no saving shown.
      offered(
        "d",
        "Anthropic",
        { input: 3, output: 15 },
        { ...OFFICIAL, input: 3.5, output: 10 },
      ),
      // original_* is our own 1.0x lane, not an official price.
      model({
        model_name: "e",
        vendor: "Anthropic",
        input_price: 3,
        output_price: 15,
        original_input_price: 5,
        original_output_price: 25,
      }),
    ];
    for (const m of cases)
      expect(priceReceiptRow(CLIENT, m).official).toBeNull();
  });
});

const CATALOG: GalleryModel[] = [
  offered(
    "claude-opus-5",
    "Anthropic",
    { input: 3, output: 15 },
    { ...OFFICIAL, input: 5, output: 25 },
    9,
  ),
  offered(
    "claude-sonnet-5",
    "Anthropic",
    { input: 1, output: 5 },
    undefined,
    8,
  ),
  offered("gpt-6", "OpenAI", { input: 2, output: 8 }, undefined, 9),
  offered(
    "deepseek-v4",
    "DeepSeek",
    { input: 0.3, output: 1.2 },
    { ...OFFICIAL, input: 0.5, output: 2 },
    9,
  ),
  offered("gemini-3-pro", "Google", { input: 2, output: 12 }, undefined, 9),
  offered("qwen-4", "Alibaba", { input: 1, output: 3 }, undefined, 9),
  // Never on a receipt: free, fixed-price, image output.
  model({ model_name: "deepseek-v4:free", vendor: "DeepSeek", is_free: true }),
  model({
    model_name: "kling-v3",
    vendor: "Kling",
    type: "video",
    is_fixed_price: true,
    fixed_price: 0.3,
  }),
  model({ model_name: "gpt-image-2", vendor: "OpenAI", type: "image" }),
];

/** The same catalog with every comparison dropped: no verified discount. */
const UNVERIFIED: GalleryModel[] = CATALOG.map(
  ({ public_price: _drop, ...m }) => m,
);

describe("v2.4 §4 receipt: the roll comes from the real catalog", () => {
  const pool = buildReceiptPool(UNVERIFIED);

  test("one row per client, on its usual vendor, preferring a fresh model", () => {
    expect(pool.map((r) => [r.client, r.modelName])).toEqual([
      ["Claude Code", "claude-opus-5"],
      ["Codex", "gpt-6"],
      ["DSH", "deepseek-v4"],
      ["Cursor", "gemini-3-pro"],
      // OpenCode's vendors are all used: the first of them again
      ["OpenCode", "deepseek-v4"],
      ["Cline", "claude-sonnet-5"],
      // then the least-printed model of the client's vendors
      ["WorkBuddy", "gpt-6"],
      ["Aider", "claude-opus-5"],
    ]);
    expect(pool).toHaveLength(RECEIPT_CLIENTS.length);
    expect(new Set(pool.map((r) => r.id)).size).toBe(pool.length);
  });

  test("only paid, token-priced text models are ever printed", () => {
    const names = new Set(pool.map((r) => r.modelName));
    for (const never of ["deepseek-v4:free", "kling-v3", "gpt-image-2"])
      expect(names.has(never)).toBe(false);
  });

  test("deterministic: catalog order never changes the paper (React #418)", () => {
    expect(buildReceiptPool([...UNVERIFIED].reverse())).toEqual(pool);
    expect(buildReceiptPool([...CATALOG].reverse())).toEqual(
      buildReceiptPool(CATALOG),
    );
  });

  test("an empty or unpriceable catalog prints nothing", () => {
    expect(buildReceiptPool([])).toEqual([]);
    expect(
      buildReceiptPool([model({ model_name: "f", is_free: true })]),
    ).toEqual([]);
  });

  test("the window shows four rows, newest on top, and each step prints one more", () => {
    const first = receiptWindow(pool, 0);
    expect(first).toHaveLength(RECEIPT_VISIBLE);
    expect(first.map((r) => r.client)).toEqual([
      "Claude Code",
      "Codex",
      "DSH",
      "Cursor",
    ]);
    // One print step: a new row on top, the rest shift down one.
    const next = receiptWindow(pool, -1);
    expect(next[0]?.client).toBe("Aider");
    expect(next.slice(1)).toEqual(first.slice(0, 3));
    // A small catalog never repeats a row on one paper.
    expect(receiptWindow(pool.slice(0, 2), 0)).toHaveLength(2);
    expect(receiptWindow([], 3)).toEqual([]);
  });
});

describe("v2.4 §4 receipt: the footer only counts verified savings", () => {
  const row = (paid: number, official: number | null): ReceiptRow => ({
    id: `${paid}:${official}`,
    client: "c",
    modelName: "m",
    vendor: "v",
    input: 1,
    output: 1,
    paid,
    official,
  });

  test("saved and percent come from verified rows only", () => {
    const s = receiptSummary([
      row(0.06, 0.1),
      row(0.02, null),
      row(0.03, 0.05),
      row(0.01, null),
    ]);
    expect(s.verified).toBe(2);
    expect(s.saved).toBe(0.06);
    // 0.06 saved of 0.15 listed, NOT of everything on the paper
    expect(s.percent).toBe(40);
    expect(s.billed).toBe(0.12);
  });

  test("no verified row: no saving at all, only the total billed", () => {
    const s = receiptSummary([row(0.06, null), row(0.02, null)]);
    expect(s).toEqual({ billed: 0.08, verified: 0, saved: 0, percent: 0 });
  });

  test("the live catalog paper: every row of four is verified", () => {
    const s = receiptSummary(receiptWindow(buildReceiptPool(CATALOG), 0));
    expect(s.verified).toBe(RECEIPT_VISIBLE);
    expect(s.saved).toBeGreaterThan(0);
    expect(s.percent).toBeGreaterThan(0);
    expect(s.percent).toBeLessThan(100);
  });

  test("money keeps cents of a cent on small calls", () => {
    expect(formatReceiptUsd(0.10342)).toBe("$0.1034");
    expect(formatReceiptUsd(0.0006)).toBe("$0.0006");
    expect(formatReceiptUsd(1.5)).toBe("$1.50");
    expect(formatReceiptUsd(0)).toBe("$0.00");
    expect(formatReceiptUsd(Number.NaN)).toBe("$0.00");
  });
});

describe("receipt selection with and without featured models", () => {
  // The test catalog's shape on 2026-11-30: the newest flagships carry no
  // official comparison, seven older ones do.
  const MIXED: GalleryModel[] = [
    offered(
      "claude-fable-5",
      "Anthropic",
      { input: 4, output: 20 },
      undefined,
      99,
    ),
    offered("gpt-5.4-pro", "OpenAI", { input: 20, output: 120 }, undefined, 98),
    offered("gpt-5.5-pro", "OpenAI", { input: 25, output: 150 }, undefined, 99),
    offered("gemini-3-pro", "Google", { input: 2, output: 12 }, undefined, 99),
    offered(
      "claude-sonnet-4-6",
      "Anthropic",
      { input: 2.4, output: 12 },
      { ...OFFICIAL, input: 3, output: 15 },
      50,
    ),
    offered(
      "gpt-5.4",
      "OpenAI",
      { input: 2, output: 12 },
      { ...OFFICIAL, input: 2.5, output: 15 },
      51,
    ),
    offered(
      "gpt-4o",
      "OpenAI",
      { input: 1.9, output: 7.5 },
      { ...OFFICIAL, input: 2.5, output: 10 },
      30,
    ),
    offered(
      "gemini-2.5-pro",
      "Google",
      { input: 0.9, output: 7 },
      { ...OFFICIAL, input: 1.25, output: 10 },
      40,
    ),
    offered(
      "gemini-2.5-flash",
      "Google",
      { input: 0.2, output: 1.7 },
      { ...OFFICIAL, input: 0.3, output: 2.5 },
      40,
    ),
    // A comparison that is not a verified discount never joins the roll:
    // the provider is cheaper, or the source is not https.
    offered(
      "deepseek-v4",
      "DeepSeek",
      { input: 0.5, output: 2 },
      { ...OFFICIAL, input: 0.3, output: 1.2 },
      60,
    ),
    offered(
      "qwen-4",
      "Alibaba",
      { input: 1, output: 3 },
      { ...OFFICIAL, source_url: "http://example.com", input: 2, output: 6 },
      60,
    ),
  ];
  const VERIFIED = new Set([
    "claude-sonnet-4-6",
    "gpt-5.4",
    "gpt-4o",
    "gemini-2.5-pro",
    "gemini-2.5-flash",
  ]);
  const pool = buildReceiptPool(MIXED);

  test("featured models use their own catalog rates on the first paper", () => {
    const opus = offered("claude-opus-5-5", "Anthropic", {
      input: 4,
      output: 8,
    });
    const sol = offered(
      "gpt-6.2-sol",
      "OpenAI",
      { input: 1, output: 5 },
      {
        ...OFFICIAL,
        input: 2,
        output: 10,
      },
    );
    const neon = offered("gemini-4-neon", "Google", { input: 3, output: 9 });
    const catalog = [...MIXED, opus, sol, neon];
    const paper = receiptWindow(buildReceiptPool(catalog), 0);
    expect(paper[0]).toMatchObject({
      modelName: opus.model_name,
      client: "Claude Code",
      paid: 0.11472,
      official: null,
    });
    expect(paper[1]).toMatchObject({
      modelName: sol.model_name,
      client: "Codex",
      paid: 0.02406,
      official: 0.04812,
    });
    expect(paper[3]).toMatchObject({
      modelName: neon.model_name,
      client: "Cursor",
      paid: 0.026655,
      official: null,
    });
    expect(receiptWindow(buildReceiptPool(catalog.reverse()), 0)).toEqual(
      paper,
    );
  });

  test("offline or unpriceable featured models leave their slots to the usual pool", () => {
    const unavailable = [
      {
        ...offered("claude-opus-5-5", "Anthropic", { input: 1, output: 2 }),
        online: false,
      },
      offered("gpt-6.2-sol", "OpenAI", { input: 0, output: 3 }),
      model({
        model_name: "gemini-4-neon",
        vendor: "Google",
        is_fixed_price: true,
        fixed_price: 3,
      }),
    ];
    expect(buildReceiptPool([...MIXED, ...unavailable])).toEqual(pool);
  });

  test("a full roll, drawn only from verified discounted models", () => {
    expect(pool).toHaveLength(RECEIPT_CLIENTS.length);
    for (const row of pool) {
      expect(VERIFIED.has(row.modelName)).toBe(true);
      expect(row.official).not.toBeNull();
      expect(row.official as number).toBeGreaterThan(row.paid);
    }
    expect(new Set(pool.map((r) => r.id)).size).toBe(pool.length);
  });

  test("clients keep their usual vendor and rotate before reusing", () => {
    const of = (client: string) =>
      pool.find((r) => r.client === client)?.modelName;
    expect(of("Claude Code")).toBe("claude-sonnet-4-6");
    expect(of("Codex")).toBe("gpt-5.4");
    // DSH has no DeepSeek model with a verified discount: the best fresh
    // model, which leaves Cursor the next fresh Google one.
    expect(of("DSH")).toBe("gemini-2.5-pro");
    expect(of("Cursor")).toBe("gemini-2.5-flash");
    // Every verified model is printed before any is printed three times.
    expect(new Set(pool.map((r) => r.modelName))).toEqual(VERIFIED);
  });

  test("every window of four shows four struck prices and a saving", () => {
    for (let start = 0; start > -pool.length; start--) {
      const rows = receiptWindow(pool, start);
      expect(rows).toHaveLength(RECEIPT_VISIBLE);
      for (const row of rows) {
        expect(row.official !== null && row.official > row.paid).toBe(true);
      }
      const s = receiptSummary(rows);
      expect(s.verified).toBe(RECEIPT_VISIBLE);
      expect(s.saved).toBeGreaterThan(0);
    }
  });

  test("deterministic under catalog order (React #418)", () => {
    expect(buildReceiptPool([...MIXED].reverse())).toEqual(pool);
  });

  test("a client no verified model is cheaper for prints no row", () => {
    // Cheaper input, dearer output: a discount only for input-heavy calls.
    const split = offered(
      "split",
      "OpenAI",
      { input: 1, output: 20 },
      { ...OFFICIAL, input: 2, output: 10 },
    );
    const heavyIn: ReceiptClient = { ...CLIENT, name: "in", input: 100_000 };
    const heavyOut: ReceiptClient = { ...CLIENT, name: "out", output: 50_000 };
    const rows = buildReceiptPool(
      [split, offered("plain", "OpenAI", { input: 1, output: 2 })],
      [heavyIn, heavyOut],
    );
    expect(rows.map((r) => [r.client, r.modelName])).toEqual([["in", "split"]]);
    expect(rows[0]?.official).not.toBeNull();
  });

  test("no discounted model in the whole catalog: the plain roll", () => {
    const none = MIXED.filter((m) => !VERIFIED.has(m.model_name));
    const fallback = buildReceiptPool(none);
    expect(fallback).toHaveLength(RECEIPT_CLIENTS.length);
    for (const row of fallback) expect(row.official).toBeNull();
    const first = receiptWindow(fallback, 0);
    expect(first).toHaveLength(RECEIPT_VISIBLE);
    expect(receiptSummary(first)).toMatchObject({ verified: 0, saved: 0 });
    // The flagships are back on the paper.
    expect(fallback[0]?.modelName).toBe("claude-fable-5");
  });
});

describe("Sprint 2b receipt copy: 18 locales, short and symbolic", () => {
  const DIR = join(import.meta.dir, "../../../../../public/i18n");
  const LOCALES = readdirSync(DIR).filter((f) => f.endsWith(".json"));
  const receipt = (file: string): Record<string, string> =>
    JSON.parse(readFileSync(join(DIR, file), "utf8")).HOME.RECEIPT;
  const KEYS = Object.keys(receipt("en.json")).sort();

  test("all 18 carry the same receipt keys", () => {
    expect(LOCALES).toHaveLength(18);
    expect(KEYS).toEqual([
      "EMPTY",
      "OFFICIAL",
      "SAVED",
      "SUBTITLE",
      "TITLE",
      "TOKENS",
      "TOTAL",
    ]);
    for (const file of LOCALES)
      expect(Object.keys(receipt(file)).sort()).toEqual(KEYS);
  });

  test("tokens read in → out everywhere, with no in / out words", () => {
    for (const file of LOCALES)
      expect(receipt(file).TOKENS).toBe("{input} → {output}");
  });

  test("the footer labels carry the count and never the amount", () => {
    for (const file of LOCALES) {
      const { SAVED, TOTAL, TITLE } = receipt(file);
      for (const label of [SAVED, TOTAL]) {
        expect(label).toContain("{count, plural,");
        expect(label).not.toMatch(/\{(saved|total|percent)\}/);
      }
      expect(TITLE).not.toContain("·");
    }
  });
});

describe("receipt numeric print positions", () => {
  const pool = buildReceiptPool(CATALOG);
  const roundUsd = (n: number) => Number(n.toFixed(8));

  test("the initial window retains the exact original rows", () => {
    const initial = receiptWindow(pool, 0);
    expect(initial).toEqual(pool.slice(0, RECEIPT_VISIBLE));
    initial.forEach((row, i) => expect(row).toBe(pool[i]!));
  });

  test("negative positions vary deterministically and retain real rates", () => {
    for (let slot = -1; slot >= -pool.length * 3; slot--) {
      const row = receiptWindow(pool, slot)[0]!;
      const base = pool[((slot % pool.length) + pool.length) % pool.length]!;
      const previous = receiptWindow(pool, slot - pool.length)[0]!;
      expect(receiptWindow(pool, slot)[0]).toEqual(row);
      expect(row.id).toBe(base.id);
      expect([row.input, row.output]).not.toEqual([base.input, base.output]);
      expect([row.input, row.output]).not.toEqual([
        previous.input,
        previous.output,
      ]);
      for (const key of ["input", "output"] as const) {
        expect(row[key]).toBeGreaterThanOrEqual(Math.round(base[key] * 0.85));
        expect(row[key]).toBeLessThanOrEqual(Math.round(base[key] * 1.15));
      }
      const source = CATALOG.find((m) => m.model_name === row.modelName)!;
      const rates = source.public_price!.rates;
      expect(row.paid).toBe(
        roundUsd(
          (row.input * rates.input! + row.output * rates.output!) / 1_000_000,
        ),
      );
      if (base.official !== null) {
        const official = source.public_price!.comparison!.rates;
        expect(row.official).toBe(
          roundUsd(
            (row.input * official.input! + row.output * official.output!) /
              1_000_000,
          ),
        );
        expect(row.official!).toBeGreaterThan(row.paid);
      } else {
        expect(row.official).toBeNull();
      }
    }
  });

  test("moving paper preserves every existing row including the outgoing row", () => {
    for (let start = -1; start >= -pool.length * 2; start--) {
      const previous = receiptWindow(pool, start + 1);
      const next = receiptWindow(pool, start);
      expect(next.slice(1)).toEqual(previous.slice(0, 3));
      expect(
        receiptWindow(pool, start, RECEIPT_VISIBLE + 1)[RECEIPT_VISIBLE],
      ).toEqual(previous[RECEIPT_VISIBLE - 1]);
    }
  });

  test("rows without stored rates scale their known prices proportionally", () => {
    const base = { ...pool[0]! };
    const row = receiptWindow([base], -1)[0]!;
    const ratio = (row.input + row.output) / (base.input + base.output);
    expect(row.paid).toBe(roundUsd(base.paid * ratio));
    expect(row.official).toBe(
      base.official === null ? null : roundUsd(base.official * ratio),
    );
  });
});
