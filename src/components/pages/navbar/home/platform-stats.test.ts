import { expect, test } from "bun:test";
import { showLiveThroughput } from "./platform-stats";

test("throughput appears only when both cumulative thresholds are reached", () => {
  expect(showLiveThroughput(99_999, 1_000)).toBe(false);
  expect(showLiveThroughput(100_000, 999)).toBe(false);
  expect(showLiveThroughput(100_000, 1_000)).toBe(true);
});
