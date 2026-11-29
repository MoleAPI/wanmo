import { describe, expect, it } from "bun:test";
import {
  deriveLiveFailover,
  ILLUSTRATIVE_LANES,
  MAX_DIAGRAM_LANES,
} from "./failover-lanes";

const row = (
  name: string,
  up: number,
  total: number,
  status = "success",
  sampled_at?: number,
) => ({ name, status, up_channels: up, total_channels: total, sampled_at });

describe("deriveLiveFailover", () => {
  it("is null without data, so the diagram labels itself illustrative", () => {
    expect(deriveLiveFailover(undefined)).toBeNull();
    expect(deriveLiveFailover(null)).toBeNull();
    expect(deriveLiveFailover([])).toBeNull();
  });

  it("is null when no model reports two lanes", () => {
    expect(deriveLiveFailover([row("a", 1, 1), row("b", 0, 1)])).toBeNull();
  });

  it("ignores rows without a name", () => {
    expect(deriveLiveFailover([row("", 3, 3)])).toBeNull();
  });

  it("picks the model with the most upstream lanes", () => {
    const live = deriveLiveFailover([row("small", 2, 2), row("big", 4, 5)]);
    expect(live?.model).toBe("big");
    expect(live?.up).toBe(4);
    expect(live?.total).toBe(5);
  });

  it("caps the drawn lanes and marks the missing ones down", () => {
    const live = deriveLiveFailover([row("m", 1, 5)]);
    expect(live?.lanes).toEqual(["ok", "down", "down"]);
    expect(live?.lanes.length).toBe(MAX_DIAGRAM_LANES);
  });

  it("draws every lane ok when all are up", () => {
    expect(deriveLiveFailover([row("m", 2, 2)])?.lanes).toEqual(["ok", "ok"]);
  });

  it("flags the last lane warn on a degraded model with all drawn lanes up", () => {
    expect(deriveLiveFailover([row("m", 3, 3, "degraded")])?.lanes).toEqual([
      "ok",
      "ok",
      "warn",
    ]);
  });

  it("clamps an up count above the total", () => {
    expect(deriveLiveFailover([row("m", 9, 2)])?.up).toBe(2);
  });

  it("reads probe time in seconds or milliseconds", () => {
    expect(
      deriveLiveFailover([row("m", 2, 2, "success", 1700000000)])?.sampledAt,
    ).toBe(1700000000);
    expect(
      deriveLiveFailover([row("m", 2, 2, "success", 1700000000123)])?.sampledAt,
    ).toBe(1700000000);
    expect(deriveLiveFailover([row("m", 2, 2)])?.sampledAt).toBeNull();
  });

  it("keeps a fixed illustrative state with one lane down", () => {
    expect(ILLUSTRATIVE_LANES).toEqual(["ok", "ok", "down"]);
  });
});
