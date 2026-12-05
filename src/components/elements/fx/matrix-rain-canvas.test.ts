import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  RAIN_DEPTH_LAYERS,
  RAIN_NEAR_GLOW,
  RAIN_PALETTES,
  rainDepth,
} from "./matrix-rain-canvas";
import { buildShellCss, shellBackdrop } from "@/lib/theme/shell-themes";

const ROOT = join(import.meta.dir, "../../../..");
const src = readFileSync(
  join(import.meta.dir, "matrix-rain-canvas.tsx"),
  "utf8",
);
const css = readFileSync(join(ROOT, "src/app/globals.css"), "utf8");

test("theme changes paint immediately and disconnect on unmount", () => {
  expect(src).toContain('attributeFilter: ["class"]');
  expect(src).toContain("if (!initial) start();");
  expect(src).toMatch(
    /tick\(\);\s*lastTick = performance.now\(\);\s*rafId = requestAnimationFrame\(frame\);/,
  );
  expect(src).toContain("observer.disconnect();");
});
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

  test("near heads bloom; reduced motion still draws a still frame", () => {
    expect(RAIN_NEAR_GLOW).toBeGreaterThan(0);
    expect(src).toContain("const bloom = layer.slow === 0;");
    expect(src).toContain("ctx.globalAlpha = layer.alpha;");
    expect(src).toMatch(
      /if \(reducedQuery\.matches \|\| lowPower\) \{\s*drawStatic\(\);/,
    );
    expect(src).toContain("depth.alpha * (n === 0 ? 0.8");
  });
});

describe("v2.4 §11 dark rain tuning", () => {
  test("phosphor near-white heads over Matrix green trails, dark only", () => {
    expect(RAIN_PALETTES.dark.head).toBe("#e6fff2");
    expect(RAIN_PALETTES.dark.trail).toEqual(["#00ff88", "#10b981"]);
    expect(Object.keys(RAIN_PALETTES)).toEqual(["dark"]);
  });

  test("20px desktop column pitch and a 0.055 trail fade", () => {
    expect(src).toContain("const CELL_W_DESKTOP = 20;");
    expect(src).toContain("const FADE = 0.055;");
  });

  test("--mx-rain is 0.34 (0.30-0.36), lit only in the dark shell", () => {
    // v2.5 item 3: the registry owns it; globals.css only reads it.
    expect(css).not.toMatch(/--mx-rain: [\d.]+;/);
    const values = [...buildShellCss().matchAll(/--mx-rain: ([\d.]+);/g)].map(
      (m) => Number(m[1]),
    );
    expect(values).toEqual([0, 0.34]);
    expect(values[1]).toBeGreaterThanOrEqual(0.3);
    expect(values[1]).toBeLessThanOrEqual(0.36);
  });

  test("dark veil only takes a light edge off; cards keep a solid surface", () => {
    const veil = css.slice(
      css.indexOf(".dark :is(.wanmo-shell, .wanmo-matrix-home) .matrix-veil {"),
    );
    const body = veil.slice(0, veil.indexOf("}"));
    expect(body).toContain("transparent 50%");
    // Every page-colour stop is a partial wash, never a solid edge.
    expect(body.split("var(--background)").length).toBe(
      body.split("color-mix(").length,
    );
    expect(css).toContain(".dark .wanmo-matrix-home {");
    expect(css).toContain("--card: #050c08;");
  });
});

describe("v2.4 §12 light mode: ribbons, no rain", () => {
  test("the canvas starts nothing until the theme is dark", () => {
    const effect = src.slice(src.indexOf("useEffect(() => {"));
    const guard = effect.indexOf(
      'if (shellBackdrop(theme).kind !== "rain") return;',
    );
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(effect.indexOf("canvasRef.current"));
    expect(guard).toBeLessThan(effect.indexOf("getContext"));
    expect(shellBackdrop(undefined).kind).toBe("ribbons");
    expect(shellBackdrop("light").kind).toBe("ribbons");
    expect(shellBackdrop("dark").kind).toBe("rain");
    expect(css).toMatch(
      /:is\(\.wanmo-shell, \.wanmo-matrix-home\) \.matrix-rain-canvas \{\s*display: var\(--mx-rain-display, none\);/,
    );
  });
});
