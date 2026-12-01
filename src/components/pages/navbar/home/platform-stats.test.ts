import { expect, test } from "bun:test";
import type { PricingCatalogModel } from "@/openapi";
import { platformStats, showLiveThroughput } from "./platform-stats";

test("throughput appears only when both cumulative thresholds are reached", () => {
  expect(showLiveThroughput(99_999, 1_000)).toBe(false);
  expect(showLiveThroughput(100_000, 999)).toBe(false);
  expect(showLiveThroughput(100_000, 1_000)).toBe(true);
});

test("native protocols count gateway capabilities rather than catalog diversity", () => {
  const model = {
    online: true,
    supported_endpoint_types: ["openai"],
  } as PricingCatalogModel;
  expect(platformStats([model]).protocols).toBe(3);
  expect(platformStats([]).protocols).toBe(3);
});
