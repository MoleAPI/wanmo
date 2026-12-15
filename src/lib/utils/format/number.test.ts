import { describe, expect, test } from "bun:test";
import { formatUsdAmount, roundUsd } from "./number";

describe("exact USD amounts", () => {
  test("binary float noise is removed", () => {
    expect(formatUsdAmount(0.5249999999999999)).toBe("0.525");
    expect(formatUsdAmount(0.1 + 0.2)).toBe("0.3");
    expect(formatUsdAmount(0.35 * 1.5)).toBe("0.525");
    expect(roundUsd(0.5249999999999999)).toBe(0.525);
    expect(roundUsd(0.30000000000000004)).toBe(0.3);
  });

  test("no padding zeros, no exponent, no rounding to cents", () => {
    expect(formatUsdAmount(2)).toBe("2");
    expect(formatUsdAmount(8.5)).toBe("8.5");
    expect(formatUsdAmount(100)).toBe("100");
    expect(formatUsdAmount(0)).toBe("0");
    expect(formatUsdAmount(0.0375)).toBe("0.0375");
    expect(formatUsdAmount(0.0000001)).toBe("0.0000001");
    expect(formatUsdAmount(1234.5678)).toBe("1234.5678");
  });
});
