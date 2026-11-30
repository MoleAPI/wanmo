import { describe, expect, test } from "bun:test";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  RAIN_DEPTH_LAYERS,
  RAIN_NEAR_GLOW,
  RAIN_PALETTES,
  rainDepth,
} from "./matrix-rain-canvas";
import {
  buildShellCss,
  RIBBONS_ASSET,
  SHELL_THEMES,
  shellBackdrop,
} from "@/lib/theme/shell-themes";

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

describe("v2.4 §12 light mode: metallic ribbons, no rain", () => {
  test("the canvas starts nothing until the theme is dark", () => {
    const effect = src.slice(src.indexOf("useEffect(() => {"));
    const guard = effect.indexOf(
      'if (shellBackdrop(resolvedTheme).kind !== "rain") return;',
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

  test("home renders two ribbon layers from the registry asset, unfetched in dark", () => {
    expect(home).toContain('{shellUsesBackdrop("ribbons") && (');
    expect(home).toContain('<div className="matrix-ribbons absolute inset-0">');
    expect(home).toContain('<RibbonsLayer layer="back" />');
    expect(home).toContain('<RibbonsLayer layer="front" />');
    expect(home).toContain('<span className="matrix-ribbons-sheen" />');
    // No Tailwind mode class: the registry's --mx-ribbons-display decides.
    expect(home).not.toContain("dark:hidden");
    expect(home).toContain("srcSet={RIBBONS_ASSET.avif}");
    expect(home).toContain('type="image/avif"');
    expect(home).toContain("src={RIBBONS_ASSET.webp}");
    expect(RIBBONS_ASSET.avif).toBe("/images/home/light-metallic-ribbons.avif");
    expect(RIBBONS_ASSET.webp).toBe("/images/home/light-metallic-ribbons.webp");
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

  test("ribbons blend into the page; opacity comes from the registry", () => {
    const rule = css.slice(
      css.indexOf(":is(.wanmo-shell, .wanmo-matrix-home) .matrix-ribbons {"),
    );
    const body = rule.slice(0, rule.indexOf("\n}"));
    expect(body).toContain("mix-blend-mode: multiply;");
    expect(body).toContain("mask-image: radial-gradient(");
    expect(body).toContain("display: var(--mx-ribbons-display, none);");
    expect(body).toContain("opacity: var(--mx-ribbons-opacity, 0.76);");
    const backdrop = SHELL_THEMES.light.backdrop;
    if (backdrop.kind !== "ribbons") throw new Error("light must use ribbons");
    expect(backdrop.opacity).toBeGreaterThanOrEqual(0.65);
    expect(backdrop.opacity).toBeLessThanOrEqual(0.8);
  });

  test("v2.5 item 3: two counter-drifting GPU layers and a sheen, 18-26s cycles", () => {
    const backdrop = SHELL_THEMES.light.backdrop;
    if (backdrop.kind !== "ribbons") throw new Error("light must use ribbons");
    for (const seconds of [...backdrop.driftSeconds, backdrop.sheenSeconds]) {
      expect(seconds).toBeGreaterThanOrEqual(18);
      expect(seconds).toBeLessThanOrEqual(26);
    }
    // Different cycles, so the layers never lock into one rigid motion.
    expect(backdrop.driftSeconds[0]).not.toBe(backdrop.driftSeconds[1]);
    const shell = buildShellCss();
    expect(shell).toContain("--mx-ribbons-drift-front: 22s;");
    expect(shell).toContain("--mx-ribbons-drift-back: 26s;");
    expect(shell).toContain("--mx-ribbons-sheen: 18s;");

    const keyframes = (name: string) => {
      const at = css.indexOf(`@keyframes ${name} {`);
      expect(at).toBeGreaterThan(-1);
      return css.slice(at, css.indexOf("\n}", at));
    };
    const front = keyframes("wm-ribbon-drift-front");
    const back = keyframes("wm-ribbon-drift-back");
    const sheen = keyframes("wm-ribbon-sheen");
    // Transform only (composited), never a repainting property.
    for (const frames of [front, back, sheen]) {
      expect(frames).toContain("translate3d(");
      expect(frames).not.toMatch(/\b(top|left|width|height|background)[-:]/);
    }
    // Every scale stays >= 1.1 on a layer bled 6% past the viewport, and no
    // drift exceeds 2%, so an edge never comes into view.
    const scales = [...`${front}${back}`.matchAll(/ scale\(([\d.]+)\)/g)].map(
      (m) => Number(m[1]),
    );
    expect(scales.length).toBe(4);
    for (const scale of scales) expect(scale).toBeGreaterThanOrEqual(1.1);
    const drifts = [
      ...`${front}${back}`.matchAll(/translate3d\((-?[\d.]+)%, (-?[\d.]+)%/g),
    ].flatMap((m) => [Math.abs(Number(m[1])), Math.abs(Number(m[2]))]);
    for (const drift of drifts) expect(drift).toBeLessThanOrEqual(2);
    expect(css).toMatch(
      /\.matrix-ribbons-layer \{\s*position: absolute;\s*inset: -6%;/,
    );
    // The back layer mirrors the raster, the front does not.
    expect(back.match(/scaleX\(-1\)/g) ?? []).toHaveLength(2);
    expect(front).not.toContain("scaleX(-1)");
    // The retired single-layer breath is gone.
    expect(css).not.toContain("wm-ribbon-breathe");
  });

  test("reduced motion: both layers at rest, no sheen", () => {
    const reduced = css.slice(
      css.indexOf("@media (prefers-reduced-motion: reduce)"),
    );
    expect(reduced).toMatch(
      /\.matrix-ribbons-layer \{\s*animation: none;\s*will-change: auto;/,
    );
    expect(reduced).toMatch(/\.matrix-ribbons-sheen \{\s*display: none;/);
  });
});
