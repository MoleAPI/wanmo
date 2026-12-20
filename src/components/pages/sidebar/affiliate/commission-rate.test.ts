import { expect, test } from "bun:test";
import { commissionRate } from "./commission-rate";

test("hide unavailable commission and respect a zero account override", () => {
  expect(commissionRate(0, 10)).toBeUndefined();
  expect(commissionRate(undefined, 0)).toBeUndefined();
  expect(commissionRate()).toBeUndefined();
  expect(commissionRate(undefined, 10)).toBe(10);
  expect(commissionRate(5, 10)).toBe(5);
});
