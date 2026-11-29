import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  RAIN_DEPTH_LAYERS,
  RAIN_NEAR_GLOW,
  rainDepth,
} from "./matrix-rain-canvas";

describe("v2.4 §11 rain depth", () => {
  test("three planes: far is dimmer and slower, near is full strength", () => {
    expect(RAIN_DEPTH_LAYERS).toHaveLength(3);
    const alphas = RAIN_DEPTH_LAYERS.map((l) => l.alpha);
    const slows = RAIN_DEPTH_LAYERS.map((l) => l.slow);
    expect([...alphas].sort((a, b) => a - b)).toEqual(alphas);
    expect([...slows].sort((a, b) => b - a)).toEqual(slows);
    expect(alphas.at(-1)).toBe(1);
    expect(alphas[0]).toBeGreaterThan(0.2);
    const weights = RAIN_DEPTH_LAYERS.reduce((sum, l) => sum + l.weight, 0);
    expect(weights).toBeCloseTo(1, 6);
  });

  test("rainDepth maps a uniform draw onto the planes by weight", () => {
    expect(rainDepth(0)).toBe(0);
    expect(rainDepth(0.39)).toBe(0);
    expect(rainDepth(0.4)).toBe(1);
    expect(rainDepth(0.74)).toBe(1);
    expect(rainDepth(0.75)).toBe(2);
    expect(rainDepth(0.999)).toBe(2);
    const counts = [0, 0, 0];
    for (let i = 0; i < 1000; i++) counts[rainDepth(i / 1000)]! += 1;
    expect(counts).toEqual([400, 350, 250]);
  });

  test("near heads bloom only in the dark theme; reduced motion still draws a still frame", () => {
    expect(RAIN_NEAR_GLOW).toBeGreaterThan(0);
    const src = readFileSync(
      join(import.meta.dir, "matrix-rain-canvas.tsx"),
      "utf8",
    );
    expect(src).toContain("const bloom = dark && layer.slow === 0;");
    expect(src).toContain("ctx.globalAlpha = layer.alpha;");
    expect(src).toMatch(
      /if \(reducedQuery\.matches \|\| lowPower\) \{\s*drawStatic\(\);/,
    );
    expect(src).toContain("depth.alpha * (n === 0 ? 0.8");
  });

  test("dark rain opacity doubles to 0.24, light stays 0.06", () => {
    const css = readFileSync(
      join(import.meta.dir, "../../../app/globals.css"),
      "utf8",
    );
    expect(css.match(/--mx-rain: [\d.]+;/g)).toEqual([
      "--mx-rain: 0.06;",
      "--mx-rain: 0.24;",
    ]);
  });
});
