import { describe, expect, test } from "bun:test";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  RAIN_DEPTH_LAYERS,
  RAIN_NEAR_GLOW,
  RAIN_PALETTES,
  rainDepth,
} from "./matrix-rain-canvas";

const ROOT = join(import.meta.dir, "../../../..");
const src = readFileSync(
  join(import.meta.dir, "matrix-rain-canvas.tsx"),
  "utf8",
);
const css = readFileSync(join(ROOT, "src/app/globals.css"), "utf8");
const home = readFileSync(
  join(ROOT, "src/components/pages/navbar/home/home.tsx"),
  "utf8",
);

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

  test("--mx-rain is 0.34 (0.30-0.36), set only in the dark shell", () => {
    const values = [...css.matchAll(/--mx-rain: ([\d.]+);/g)].map((m) =>
      Number(m[1]),
    );
    expect(values).toEqual([0.34]);
    expect(values[0]).toBeGreaterThanOrEqual(0.3);
    expect(values[0]).toBeLessThanOrEqual(0.36);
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

describe("v2.4 §12 light mode: metallic ribbons, no rain", () => {
  test("the canvas starts nothing until the theme is dark", () => {
    const effect = src.slice(src.indexOf("useEffect(() => {"));
    const guard = effect.indexOf('if (resolvedTheme !== "dark") return;');
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(effect.indexOf("canvasRef.current"));
    expect(guard).toBeLessThan(effect.indexOf("getContext"));
    expect(css).toMatch(
      /:is\(\.wanmo-shell, \.wanmo-matrix-home\) \.matrix-rain-canvas \{\s*display: none;/,
    );
    expect(css).toMatch(
      /\.dark :is\(\.wanmo-shell, \.wanmo-matrix-home\) \.matrix-rain-canvas \{\s*display: block;/,
    );
  });

  test("home renders the ribbons <picture>, hidden and unfetched in dark", () => {
    expect(home).toContain(
      '<picture className="matrix-ribbons absolute inset-0 dark:hidden">',
    );
    expect(home).toContain('srcSet="/images/home/light-metallic-ribbons.avif"');
    expect(home).toContain('type="image/avif"');
    expect(home).toContain('src="/images/home/light-metallic-ribbons.webp"');
    const img = home.slice(
      home.indexOf("<img"),
      home.indexOf("/>", home.indexOf("<img")),
    );
    for (const attr of [
      'alt=""',
      'aria-hidden="true"',
      'decoding="async"',
      'loading="lazy"',
    ]) {
      expect(img).toContain(attr);
    }
  });

  test("ribbon assets exist within the size caps (AVIF <= 55 KB, WebP <= 80 KB)", () => {
    const dir = join(ROOT, "public/images/home");
    expect(
      statSync(join(dir, "light-metallic-ribbons.avif")).size,
    ).toBeLessThanOrEqual(55 * 1024);
    expect(
      statSync(join(dir, "light-metallic-ribbons.webp")).size,
    ).toBeLessThanOrEqual(80 * 1024);
  });

  test("ribbons blend into the page and hold still for reduced motion", () => {
    const rule = css.slice(
      css.indexOf(":is(.wanmo-shell, .wanmo-matrix-home) .matrix-ribbons {"),
    );
    const body = rule.slice(0, rule.indexOf("\n}"));
    expect(body).toContain("mix-blend-mode: multiply;");
    expect(body).toContain("mask-image: radial-gradient(");
    const opacity = Number(body.match(/opacity: ([\d.]+);/)?.[1]);
    expect(opacity).toBeGreaterThanOrEqual(0.65);
    expect(opacity).toBeLessThanOrEqual(0.8);
    const reduced = css.slice(
      css.indexOf("@media (prefers-reduced-motion: reduce)"),
    );
    expect(reduced).toMatch(/\.matrix-ribbons \{\s*animation: none;/);
  });
});
