import { describe, expect, test } from "bun:test";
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

describe("v2.4 §4 receipt: the roll comes from the real catalog", () => {
  const pool = buildReceiptPool(CATALOG);

  test("one row per client, on its usual vendor, preferring a fresh model", () => {
    expect(pool.map((r) => [r.client, r.modelName])).toEqual([
      ["Claude Code", "claude-opus-5"],
      ["Codex", "gpt-6"],
      ["DSH", "deepseek-v4"],
      ["Cursor", "gemini-3-pro"],
      // OpenCode's vendors are all used: their best model again
      ["OpenCode", "deepseek-v4"],
      ["Cline", "claude-sonnet-5"],
      ["WorkBuddy", "deepseek-v4"],
      ["Aider", "gpt-6"],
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
    expect(buildReceiptPool([...CATALOG].reverse())).toEqual(pool);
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

  test("the live catalog paper: two verified rows of four", () => {
    const s = receiptSummary(receiptWindow(buildReceiptPool(CATALOG), 0));
    expect(s.verified).toBe(2);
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
