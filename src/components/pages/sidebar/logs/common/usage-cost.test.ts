import { expect, test } from "bun:test";
import {
  reportedUsage,
  usageCounts,
  usageCosts,
  roundingAdjustment,
  cacheHitPercent,
} from "./usage-cost";

const price = {
  model_ratio: 1,
  group_ratio: 0.5,
  user_group_ratio: -1,
  completion_ratio: 2,
  cache_ratio: 0.1,
  cache_tokens: 100,
};
const row = { prompt_tokens: 150, completion_tokens: 10 };
test("inclusive input charges cache once and uses the effective price", () => {
  const counts = usageCounts(row, price);
  expect(counts.input).toBe(150);
  const costs = usageCosts({ type: 2, quota: 40 }, counts, price);
  expect(costs?.map((line) => line.quota)).toEqual([25, 10, 5]);
  expect(costs?.[0].rate).toBe(1);
});
test("exclusive input adds reads and split writes once", () => {
  const other = {
    ...price,
    usage_semantic: "anthropic",
    cache_creation_tokens: 30,
    cache_write_tokens: 30,
    cache_creation_tokens_5m: 10,
    cache_creation_tokens_1h: 20,
    cache_creation_ratio_5m: 1.2,
    cache_creation_ratio_1h: 2,
  };
  const counts = usageCounts(row, other);
  expect(counts.input).toBe(280);
  expect(
    usageCosts({ type: 2, quota: 116 }, counts, other)?.map(
      (line) => line.quota,
    ),
  ).toEqual([75, 10, 5, 6, 20]);
  expect(usageCounts(row, { ...other, input_tokens_total: 280 })).toEqual(
    counts,
  );
});
test("do not infer a breakdown for unknown rates, unmatched totals, failures or tiered prices", () => {
  const counts = usageCounts(row, price);
  for (const other of [
    null,
    { ...price, cache_ratio: undefined },
    { ...price, billing_mode: "tiered_expr" },
    { ...price, model_price: 0.01 },
  ])
    expect(usageCosts({ type: 2, quota: 40 }, counts, other)).toBeNull();
  expect(usageCosts({ type: 2, quota: 41 }, counts, price)).toBeNull();
  expect(usageCosts({ type: 5, quota: 40 }, counts, price)).toBeNull();
});

test("rounding closes both positive and negative gaps for tiny requests", () => {
  const other = {
    model_ratio: 0.075,
    group_ratio: 0.3781,
    completion_ratio: 4,
  };
  for (const [input, output, quota, difference] of [
    [16, 1, 1, 0.00000086],
    [29, 58, 7, -0.0000008],
  ]) {
    const costs = usageCosts(
      { type: 2, quota },
      { input, output, read: 0, write: 0 },
      other,
    );
    expect(roundingAdjustment(quota, costs)).toBe(difference);
  }
  expect(roundingAdjustment(1, null)).toBe(0);
});

test("use the settled tier and count read or creation only once", () => {
  const other = {
    billing_mode: "tiered_expr",
    usage_semantic: "anthropic",
    matched_tier: "standard",
    group_ratio: 0.8665,
    user_group_ratio: -1,
    expr_b64: btoa(
      'len <= 100000 ? tier("standard", p * 0.1 + c * 0.5 + cr * 0.01 + cc * 0.125 + cc1h * 0.2) : tier("long_context", p * 0.5 + c * 2.5)',
    ),
  };
  const write = {
    ...other,
    cache_write_tokens: 7856,
    cache_creation_tokens: 7856,
    cache_creation_tokens_5m: 7856,
  };
  const read = { ...other, cache_tokens: 7856 };
  const first = usageCounts(
    { prompt_tokens: 4, completion_tokens: 212 },
    write,
  );
  const second = usageCounts(
    { prompt_tokens: 4, completion_tokens: 236 },
    read,
  );
  expect(first.input).toBe(7860);
  expect(second.input).toBe(7860);
  expect(
    usageCosts({ type: 2, quota: 472 }, first, write)?.map(
      (line) => line.count,
    ),
  ).toEqual([4, 212, 7856]);
  const billed = { type: 2, quota: 85 };
  expect(usageCosts(billed, second, read)?.at(-1)?.rate).toBeCloseTo(
    0.008665,
    8,
  );
  for (const invalid of [
    { matched_tier: "missing" },
    { expr_b64: "bad!" },
    { expr_b64: btoa('tier("standard", p * 0.1 + fixed(1))') },
    { group_ratio: 1 },
  ]) {
    expect(usageCosts(billed, second, { ...read, ...invalid })).toBeNull();
  }
});

test("a partial cache hit never looks like a complete hit", () => {
  expect(cacheHitPercent(8776, 8780)).toBe("99.95%");
  expect(cacheHitPercent(99999, 100000)).toBe(">99.99%");
  expect(cacheHitPercent(100, 100)).toBe("100.00%");
  expect(cacheHitPercent(0, 100)).toBe("0.00%");
});

test("missing cache measurements are distinct from zero", () => {
  expect(reportedUsage(row, null).read).toBeUndefined();
  expect(reportedUsage(row, price).write).toBeNull();
  expect(reportedUsage(row, { ...price, cache_creation_tokens: 0 }).write).toBe(
    0,
  );
});
