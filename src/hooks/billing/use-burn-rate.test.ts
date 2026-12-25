import { test, expect } from "bun:test";
import { estimateBurnRate } from "./use-burn-rate";

test("only project recurring spend across distinct UTC dates", () => {
  const rows = [1, 2, 3].map((d) => ({ created_at: d * 86400, quota: 700 }));
  expect(
    estimateBurnRate([rows[0], rows[0], rows[1], { ...rows[2], quota: 0 }], 300)
      .available,
  ).toBe(false);
  expect(estimateBurnRate(rows, 300 * 7608).available).toBe(false);
  expect(estimateBurnRate(rows, 300 * 90)).toMatchObject({
    available: true,
    daysRemaining: 90,
  });
  expect(estimateBurnRate(rows, 100)).toMatchObject({
    available: true,
    daysRemaining: 0,
  });
  expect(estimateBurnRate(rows, 0).available).toBe(false);
});
