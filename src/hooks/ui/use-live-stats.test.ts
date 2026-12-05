import { describe, expect, test } from "bun:test";
import {
  deriveLiveTpm,
  liveHighWater,
  liveStatsRates,
  stepLiveCount,
} from "./use-live-stats";

function simulate(perTick: number, minBatch: number, ticks: number) {
  let carry = 0;
  let total = 0;
  const increments: number[] = [];
  const recent: number[] = [];
  for (let i = 0; i < ticks; i++) {
    const step = stepLiveCount(carry, perTick, minBatch, i % 2 ? 0.75 : 0.25);
    carry = step.carry;
    total += step.increment;
    increments.push(step.increment);
    recent.push(step.sample);
    if (recent.length > 240) recent.shift();
  }
  return { carry, total, increments, recent };
}

describe("live statistics numeric pacing", () => {
  test("high traffic rolls multiple digits each tick at the request ratio", () => {
    const rates = liveStatsRates(2_000_000, 1_000, 4_800_000);
    expect(rates.minTokenBatch).toBe(1);
    const tokens = simulate(rates.tokensPerTick, rates.minTokenBatch, 240);
    expect(tokens.increments.every((n) => n >= 10_000)).toBe(true);
    expect(tokens.total).toBe(4_800_000);
    const requests = simulate(rates.requestsPerTick, 1, 750);
    expect(requests.total).toBe(24_000);
  });

  for (const tpm of [2, 20]) {
    test(`low traffic at ${tpm} TPM accumulates batches without inflating TPM`, () => {
      const rates = liveStatsRates(200_000, 1_000, tpm);
      const minute = simulate(rates.tokensPerTick, rates.minTokenBatch, 240);
      expect(minute.total).toBe(0);
      expect(deriveLiveTpm(minute.recent)).toBe(tpm);
      const batch = simulate(rates.tokensPerTick, rates.minTokenBatch, 12_000);
      expect(batch.total).toBeGreaterThanOrEqual(rates.minTokenBatch);
      expect(
        batch.increments.every((n) => n === 0 || n >= rates.minTokenBatch),
      ).toBe(true);
      expect(deriveLiveTpm(batch.recent)).toBe(tpm);
      const requests = simulate(rates.requestsPerTick, 1, 750);
      expect(requests.total).toBe(Math.floor((tpm * 10) / 200));
      expect(requests.total + requests.carry).toBeCloseTo((tpm * 10) / 200, 8);
    });
  }

  test("request growth follows average tokens per request", () => {
    const small = liveStatsRates(100_000, 1_000, 60_000);
    const large = liveStatsRates(1_000_000, 1_000, 60_000);
    expect(small.requestsPerTick).toBe(large.requestsPerTick * 10);
    expect(simulate(small.requestsPerTick, 1, 750).total).toBe(6_000);
    expect(simulate(large.requestsPerTick, 1, 750).total).toBe(600);
    expect(liveStatsRates(0, 0, 150_000).requestsPerTick).toBe(1);
    expect(liveStatsRates(1, 1, 7_500).requestsPerTick).toBe(1);
  });

  test("fractional samples drive TPM above and below the base", () => {
    for (const base of [2, 20]) {
      const low = stepLiveCount(0, base / 240, 48, 0.1);
      const high = stepLiveCount(0, base / 240, 48, 0.9);
      expect(deriveLiveTpm([low.sample])).toBeLessThan(base);
      expect(deriveLiveTpm([high.sample])).toBeGreaterThan(base);
    }
  });

  test("higher and lower snapshots preserve the high water and next increment", () => {
    for (const [snapshot, expected] of [
      [2_000, 2_000],
      [500, 1_100],
    ]) {
      const highWater = liveHighWater(snapshot!, 1_100);
      expect(highWater).toBe(expected!);
      const next = highWater + stepLiveCount(0, 100, 1, 0.5).increment;
      expect(next).toBe(expected! + 100);
      expect(liveHighWater(snapshot!, next)).toBe(next);
    }
  });
});
