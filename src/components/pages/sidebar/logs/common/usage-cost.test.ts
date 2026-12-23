import { expect, test } from "bun:test";
import { usageCounts, usageCosts } from "./usage-cost";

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
