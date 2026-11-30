import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  bundleCentre,
  bundleHalfWidth,
  bundleShape,
  clamp01,
  dampFactor,
  hexToRgb,
  isCompactField,
  isLowPowerDevice,
  mixRgb,
  RIBBON_COMPACT_BREAKPOINT,
  RIBBON_MAX_DPR,
  ribbonDpr,
  ribbonFocus,
  ribbonHash,
  ribbonPalette,
  ribbonRunMode,
  scrollNudge,
  scrollProgress,
  strandBudget,
} from "./light-ribbons-canvas";
import {
  buildShellCss,
  SHELL_THEMES,
  shellBackdrop,
  shellThemeVars,
  shellUsesBackdrop,
  type RibbonsBackdrop,
} from "@/lib/theme/shell-themes";

const ROOT = join(import.meta.dir, "../../../..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
const src = read("src/components/elements/fx/light-ribbons-canvas.tsx");
const lazy = read("src/components/elements/fx/light-ribbons-canvas-lazy.tsx");
const home = read("src/components/pages/navbar/home/home.tsx");
const css = read("src/app/globals.css");
const registry = read("src/lib/theme/shell-themes.ts");

function ribbons(): RibbonsBackdrop {
  const backdrop = SHELL_THEMES.light.backdrop;
  if (backdrop.kind !== "ribbons") throw new Error("light must use ribbons");
  return backdrop;
}
const config = ribbons();
const { checkpoints } = config;

/** WCAG relative luminance of an sRGB colour. */
function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

describe("v2.6 item 3: checkpoint colour interpolation", () => {
  test("each checkpoint returns exactly its three colours", () => {
    const expected: [number, string, string, string][] = [
      [0, "#005efa", "#38bdf8", "#d9a441"],
      [0.33, "#2563eb", "#6366f1", "#93c5fd"],
      [0.66, "#0284c7", "#0d9488", "#cbd5e1"],
      [1, "#1d4ed8", "#005efa", "#c8964b"],
    ];
    for (const [p, primary, highlight, specular] of expected) {
      expect(ribbonPalette(p, checkpoints)).toEqual({
        primary: hexToRgb(primary),
        highlight: hexToRgb(highlight),
        specular: hexToRgb(specular),
      });
    }
  });

  test("halfway between two checkpoints is the midpoint of both", () => {
    expect(ribbonPalette(0.165, checkpoints)).toEqual({
      primary: mixRgb(hexToRgb("#005efa"), hexToRgb("#2563eb"), 0.5),
      highlight: mixRgb(hexToRgb("#38bdf8"), hexToRgb("#6366f1"), 0.5),
      specular: mixRgb(hexToRgb("#d9a441"), hexToRgb("#93c5fd"), 0.5),
    });
    expect(ribbonPalette(0.495, checkpoints).primary).toEqual(
      mixRgb(hexToRgb("#2563eb"), hexToRgb("#0284c7"), 0.5),
    );
    expect(ribbonPalette(0.83, checkpoints).specular).toEqual(
      mixRgb(hexToRgb("#cbd5e1"), hexToRgb("#c8964b"), 0.5),
    );
    expect(mixRgb([0, 0, 0], [255, 100, 51], 0.5)).toEqual([128, 50, 26]);
  });

  test("every channel moves monotonically inside a segment, no hue jump", () => {
    for (let i = 0; i < checkpoints.length - 1; i++) {
      const from = checkpoints[i]!;
      const to = checkpoints[i + 1]!;
      const a = hexToRgb(from.primary);
      const b = hexToRgb(to.primary);
      let previous = a;
      for (let step = 1; step <= 20; step++) {
        const p = from.at + ((to.at - from.at) * step) / 20;
        const now = ribbonPalette(p, checkpoints).primary;
        for (let c = 0; c < 3; c++) {
          const direction = Math.sign(b[c]! - a[c]!);
          expect((now[c]! - previous[c]!) * direction).toBeGreaterThanOrEqual(
            0,
          );
        }
        previous = now;
      }
      expect(previous).toEqual(b);
    }
  });

  test("out-of-range progress clamps to the first and last checkpoint", () => {
    const first = ribbonPalette(0, checkpoints);
    const last = ribbonPalette(1, checkpoints);
    for (const p of [-0.4, -1e9, Number.NEGATIVE_INFINITY, Number.NaN])
      expect(ribbonPalette(p, checkpoints)).toEqual(first);
    for (const p of [1.0001, 7, Number.POSITIVE_INFINITY])
      expect(ribbonPalette(p, checkpoints)).toEqual(last);
    expect(clamp01(-2)).toBe(0);
    expect(clamp01(0.42)).toBe(0.42);
    expect(clamp01(3)).toBe(1);
    expect(clamp01(Number.NaN)).toBe(0);
  });

  test("hex parsing", () => {
    expect(hexToRgb("#005efa")).toEqual([0, 94, 250]);
    expect(hexToRgb("#ffffff")).toEqual([255, 255, 255]);
  });
});

describe("v2.6 item 3: scroll progress and focus parallax", () => {
  test("scroll progress is normalized, clamped, and 0 on a short page", () => {
    expect(scrollProgress(0, 4000)).toBe(0);
    expect(scrollProgress(1000, 4000)).toBe(0.25);
    expect(scrollProgress(4000, 4000)).toBe(1);
    // Rubber-band overscroll at either end.
    expect(scrollProgress(-80, 4000)).toBe(0);
    expect(scrollProgress(4300, 4000)).toBe(1);
    expect(scrollProgress(500, 0)).toBe(0);
    expect(scrollProgress(500, -20)).toBe(0);
    expect(scrollProgress(500, Number.NaN)).toBe(0);
  });

  test("focus travels upper right, mid left, lower right", () => {
    const top = ribbonFocus(0, checkpoints);
    const middle = ribbonFocus(0.5, checkpoints);
    const bottom = ribbonFocus(1, checkpoints);
    expect(top[0]).toBeGreaterThan(0.6);
    expect(top[1]).toBeLessThan(0.4);
    expect(middle[0]).toBeLessThan(0.45);
    expect(middle[1]).toBeGreaterThan(0.4);
    expect(middle[1]).toBeLessThan(0.65);
    expect(bottom[0]).toBeGreaterThan(0.6);
    expect(bottom[1]).toBeGreaterThan(0.65);
    // It only ever moves down the screen as the page scrolls down.
    let previous = top[1];
    for (let step = 1; step <= 50; step++) {
      const y = ribbonFocus(step / 50, checkpoints)[1];
      expect(y).toBeGreaterThanOrEqual(previous);
      previous = y;
    }
    expect(ribbonFocus(-3, checkpoints)).toEqual(top);
    expect(ribbonFocus(9, checkpoints)).toEqual(bottom);
    expect(ribbonFocus(0.33, checkpoints)).toEqual(checkpoints[1]!.focus);
  });

  test("a scroll nudges the phase by a bounded amount in its direction", () => {
    const max = config.scrollNudge;
    expect(scrollNudge(0, max)).toBe(0);
    expect(scrollNudge(1.5, max)).toBeCloseTo(max / 2, 6);
    expect(scrollNudge(-1.5, max)).toBeCloseTo(-max / 2, 6);
    expect(scrollNudge(50, max)).toBe(max);
    expect(scrollNudge(-50, max)).toBe(-max);
    expect(scrollNudge(Number.NaN, max)).toBe(0);
    expect(scrollNudge(Number.POSITIVE_INFINITY, max)).toBe(0);
  });

  test("damping is the registry lerp per 60 fps frame at any frame rate", () => {
    expect(dampFactor(0.06, 1000 / 60)).toBeCloseTo(0.06, 9);
    // Two 120 Hz frames ease exactly as far as one 60 Hz frame.
    const half = dampFactor(0.06, 1000 / 120);
    expect(1 - (1 - half) ** 2).toBeCloseTo(0.06, 9);
    expect(dampFactor(0.06, 0)).toBe(0);
    expect(dampFactor(0.06, -5)).toBe(0);
    expect(dampFactor(0.06, 64)).toBeLessThan(1);
    // Eases toward the target and never overshoots it.
    let value = 0;
    for (let frame = 0; frame < 600; frame++) {
      const next = value + (1 - value) * dampFactor(0.06, 1000 / 60);
      expect(next).toBeGreaterThanOrEqual(value);
      expect(next).toBeLessThanOrEqual(1);
      value = next;
    }
    expect(value).toBeCloseTo(1, 6);
  });

  test("the scroll handler is passive and reads no layout", () => {
    expect(src).toContain(
      'window.addEventListener("scroll", onScroll, { passive: true });',
    );
    const handler = src.slice(
      src.indexOf("const onScroll = () => {"),
      src.indexOf("const onVisibilityChange"),
    );
    for (const layoutRead of [
      "scrollHeight",
      "getBoundingClientRect",
      "offsetHeight",
      "clientHeight",
      "getComputedStyle",
      "draw(",
    ]) {
      expect(handler).not.toContain(layoutRead);
    }
    // The page height is measured on resize and when the page itself resizes.
    expect(src).toContain("new ResizeObserver(measurePage)");
  });
});

describe("v2.6 item 3: strand budget", () => {
  test("desktop bundles carry 18-26 strands, compact ones 10-14", () => {
    const desktop = Array.from({ length: config.bundles.desktop }, (_, i) =>
      strandBudget(config.strands.desktop, i, config.bundles.desktop),
    );
    const compact = Array.from({ length: config.bundles.compact }, (_, i) =>
      strandBudget(config.strands.compact, i, config.bundles.compact),
    );
    expect(desktop).toEqual([18, 21, 23, 26]);
    expect(compact).toEqual([10, 12, 14]);
    for (const n of desktop) {
      expect(n).toBeGreaterThanOrEqual(18);
      expect(n).toBeLessThanOrEqual(26);
    }
    for (const n of compact) {
      expect(n).toBeGreaterThanOrEqual(10);
      expect(n).toBeLessThanOrEqual(14);
    }
    expect(Math.max(...compact)).toBeLessThan(Math.min(...desktop));
    expect(strandBudget([18, 26], 0, 1)).toBe(26);
    // An index past the last bundle never exceeds the range.
    expect(strandBudget([18, 26], 9, 4)).toBe(26);
  });

  test("low power is <= 4 cores or the data saver", () => {
    expect(isLowPowerDevice(undefined)).toBe(false);
    expect(isLowPowerDevice({})).toBe(false);
    expect(isLowPowerDevice({ hardwareConcurrency: 8 })).toBe(false);
    expect(isLowPowerDevice({ hardwareConcurrency: 5 })).toBe(false);
    expect(isLowPowerDevice({ hardwareConcurrency: 4 })).toBe(true);
    expect(isLowPowerDevice({ hardwareConcurrency: 2 })).toBe(true);
    expect(
      isLowPowerDevice({
        hardwareConcurrency: 16,
        connection: { saveData: true },
      }),
    ).toBe(true);
    expect(
      isLowPowerDevice({
        hardwareConcurrency: 16,
        connection: { saveData: false },
      }),
    ).toBe(false);
  });

  test("the compact field is under 768px wide or low power", () => {
    expect(RIBBON_COMPACT_BREAKPOINT).toBe(768);
    expect(isCompactField(375, false)).toBe(true);
    expect(isCompactField(767, false)).toBe(true);
    expect(isCompactField(768, false)).toBe(false);
    expect(isCompactField(1440, false)).toBe(false);
    expect(isCompactField(3840, true)).toBe(true);
  });

  test("the device pixel ratio is capped at 2.5", () => {
    expect(RIBBON_MAX_DPR).toBe(2.5);
    expect(ribbonDpr(1)).toBe(1);
    expect(ribbonDpr(2)).toBe(2);
    expect(ribbonDpr(2.5)).toBe(2.5);
    expect(ribbonDpr(3)).toBe(2.5);
    expect(ribbonDpr(undefined)).toBe(1);
    expect(ribbonDpr(0)).toBe(1);
    expect(src).toContain("const dpr = ribbonDpr(window.devicePixelRatio);");
    expect(src).toContain("canvas.width = Math.round(width * dpr);");
  });
});

describe("v2.6 item 3: when the loop may run", () => {
  test("dark mode stops everything, whatever else is true", () => {
    for (const kind of ["rain", "none"] as const)
      for (const hidden of [true, false])
        for (const reducedMotion of [true, false])
          expect(ribbonRunMode({ kind, hidden, reducedMotion })).toBe(
            "stopped",
          );
    expect(shellBackdrop("dark").kind).toBe("rain");
    expect(shellBackdrop("light").kind).toBe("ribbons");
    expect(shellBackdrop(undefined).kind).toBe("ribbons");
  });

  test("a hidden tab stops, a visible light tab animates", () => {
    expect(
      ribbonRunMode({ kind: "ribbons", hidden: true, reducedMotion: false }),
    ).toBe("stopped");
    expect(
      ribbonRunMode({ kind: "ribbons", hidden: false, reducedMotion: false }),
    ).toBe("animate");
  });

  test("reduced motion is one still frame, never the loop", () => {
    for (const hidden of [true, false])
      expect(
        ribbonRunMode({ kind: "ribbons", hidden, reducedMotion: true }),
      ).toBe("static");
    const play = src.slice(
      src.indexOf("const play = () => {"),
      src.indexOf("const rebuild = () => {"),
    );
    const still = play.slice(
      play.indexOf('if (mode === "static") {'),
      play.indexOf("lastFrame = performance.now();"),
    );
    expect(still).toContain("draw();");
    expect(still).toContain("return;");
    expect(still).not.toContain("requestAnimationFrame");
    // Exactly one place schedules the first frame, after both early exits.
    expect(play.match(/requestAnimationFrame\(/g) ?? []).toHaveLength(1);
    expect(play.indexOf('if (mode === "stopped") return;')).toBeLessThan(
      play.indexOf("requestAnimationFrame("),
    );
    // Mount and resize both go through play(); a preference change rebuilds.
    expect(src).toMatch(/const rebuild = \(\) => \{\s*resize\(\);\s*play\(\);/);
    expect(src).toContain('reducedQuery.addEventListener("change", rebuild);');
  });

  test("the effect starts nothing in dark and cancels its frame on the way out", () => {
    const effect = src.slice(src.indexOf("useEffect(() => {"));
    const guard = effect.indexOf('if (backdrop.kind !== "ribbons") return;');
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(effect.indexOf("canvasRef.current"));
    expect(guard).toBeLessThan(effect.indexOf("getContext"));
    expect(effect).toContain("}, [resolvedTheme]);");
    const cleanup = effect.slice(effect.indexOf("return () => {"));
    expect(cleanup).toContain("stop();");
    expect(cleanup).toContain(
      'window.removeEventListener("scroll", onScroll);',
    );
    expect(cleanup).toContain("pageObserver?.disconnect();");
    expect(effect).toMatch(
      /const onVisibilityChange = \(\) => \{\s*if \(document\.hidden\) stop\(\);\s*else if \(rafId === 0 && !reducedQuery\.matches\) play\(\);/,
    );
    expect(effect).toMatch(
      /const stop = \(\) => \{\s*cancelAnimationFrame\(rafId\);\s*rafId = 0;/,
    );
  });
});

describe("v2.6 item 3: geometry", () => {
  test("bundles cross: alternating tilt, distinct waves, deterministic", () => {
    const shapes = Array.from({ length: 4 }, (_, i) => bundleShape(i, 4));
    expect(shapes.map((s) => Math.sign(s.slope))).toEqual([-1, 1, -1, 1]);
    expect(new Set(shapes.map((s) => s.frequency[0])).size).toBe(4);
    expect(shapes.reduce((sum, s) => sum + s.offset, 0)).toBeCloseTo(0, 9);
    expect(bundleShape(2, 4)).toEqual(bundleShape(2, 4));
    for (const shape of shapes) expect(shape.girth).toBeGreaterThan(0.5);
  });

  test("the centre line stays near the focus and the width is bounded", () => {
    for (let b = 0; b < config.bundles.desktop; b++) {
      const shape = bundleShape(b, config.bundles.desktop);
      for (const time of [0, 3.7, 120]) {
        const focus = ribbonFocus(0.4, checkpoints);
        const atFocus = bundleCentre(
          shape,
          focus[0],
          time,
          focus,
          config.amplitude,
        );
        // At the focus only the offset and the two harmonics remain.
        expect(Math.abs(atFocus - focus[1] - shape.offset)).toBeLessThanOrEqual(
          config.amplitude * 1.45 + 1e-9,
        );
        for (let u = 0; u <= 1; u += 0.05) {
          const half = bundleHalfWidth(shape, u, time, config.spread);
          expect(Math.abs(half)).toBeLessThanOrEqual(config.spread / 2 + 1e-9);
          expect(
            Number.isFinite(bundleCentre(shape, u, time, focus, 0.075)),
          ).toBe(true);
        }
      }
    }
  });

  test("the hash is a stable value in [0, 1)", () => {
    for (let a = 1; a < 40; a++)
      for (let b = 1; b < 30; b++) {
        const value = ribbonHash(a, b);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(1);
        expect(ribbonHash(a, b)).toBe(value);
      }
  });

  test("the canvas is only ever cleared and stroked, never filled dark", () => {
    expect(src).toContain("ctx.clearRect(0, 0, width, height);");
    expect(src).not.toContain("fillRect(");
    expect(src).not.toMatch(/#0{3,6}\b|rgba?\(0, ?0, ?0/);
    // The only fills are the dust motes, in a palette colour.
    expect(src.match(/ctx\.fill\(\)/g) ?? []).toHaveLength(1);
    expect(src).toContain("ctx.bezierCurveTo(");
    expect(src).toContain("ctx.createLinearGradient(");
  });
});

describe("v2.6 item 3: registry invariants (shell-themes.ts)", () => {
  test("four checkpoints, ascending from 0 to 1, with the spec colours", () => {
    expect(checkpoints.map((c) => c.at)).toEqual([0, 0.33, 0.66, 1]);
    expect(
      checkpoints.map((c) => [c.primary, c.highlight, c.specular]),
    ).toEqual([
      ["#005efa", "#38bdf8", "#d9a441"],
      ["#2563eb", "#6366f1", "#93c5fd"],
      ["#0284c7", "#0d9488", "#cbd5e1"],
      ["#1d4ed8", "#005efa", "#c8964b"],
    ]);
    for (const checkpoint of checkpoints) {
      for (const colour of [
        checkpoint.primary,
        checkpoint.highlight,
        checkpoint.specular,
      ])
        expect(colour).toMatch(/^#[0-9a-f]{6}$/);
      for (const axis of checkpoint.focus) {
        expect(axis).toBeGreaterThanOrEqual(0.1);
        expect(axis).toBeLessThanOrEqual(0.9);
      }
    }
    // The hero stop opens on the brand accent.
    expect(checkpoints[0]!.primary).toBe(SHELL_THEMES.light.accent);
  });

  test("no checkpoint colour is dark: nothing reads as a black block", () => {
    expect(SHELL_THEMES.light.background).toBe("#f7faff");
    for (const checkpoint of checkpoints)
      for (const colour of [
        checkpoint.primary,
        checkpoint.highlight,
        checkpoint.specular,
      ])
        expect(luminance(colour)).toBeGreaterThan(0.08);
  });

  test("bundle, strand, width and motion knobs sit inside the spec bands", () => {
    expect(config.bundles.desktop).toBeGreaterThanOrEqual(3);
    expect(config.bundles.desktop).toBeLessThanOrEqual(4);
    expect(config.bundles.compact).toBeGreaterThanOrEqual(3);
    expect(config.bundles.compact).toBeLessThanOrEqual(config.bundles.desktop);
    expect(config.strands.desktop).toEqual([18, 26]);
    expect(config.strands.compact).toEqual([10, 14]);
    expect(config.strandWidth).toEqual([0.75, 1.65]);
    expect(config.damping).toBe(0.06);
    expect(config.opacity).toBeGreaterThanOrEqual(0.65);
    expect(config.opacity).toBeLessThanOrEqual(0.8);
    expect(config.speed).toBeGreaterThan(0);
    expect(config.speed).toBeLessThanOrEqual(0.3);
    expect(config.amplitude).toBeGreaterThan(0);
    expect(config.amplitude).toBeLessThanOrEqual(0.12);
    expect(config.spread).toBeGreaterThan(0);
    expect(config.spread).toBeLessThanOrEqual(0.12);
    expect(config.dust).toBeGreaterThan(0);
    expect(config.dust).toBeLessThanOrEqual(40);
    // A fast scroll is a nudge, never a lurch.
    expect(config.scrollNudge).toBeLessThanOrEqual(1.2);
  });

  test("the component hard-codes no colour: the registry is the one place", () => {
    expect(src).not.toMatch(/#[0-9a-fA-F]{6}\b/);
    expect(src).toContain("ribbonPalette(progress, config.checkpoints)");
    expect(src).toContain("const config: RibbonsBackdrop = backdrop;");
    for (const knob of [
      "config.bundles.",
      "config.strands.",
      "config.strandWidth",
      "config.strandAlpha",
      "config.speed",
      "config.amplitude",
      "config.spread",
      "config.dust",
      "config.damping",
      "config.scrollNudge",
    ])
      expect(src).toContain(knob);
  });

  test("the registry emits the display switch and opacity, nothing retired", () => {
    const vars = shellThemeVars(SHELL_THEMES.light);
    expect(vars["mx-ribbons-display"]).toBe("block");
    expect(vars["mx-ribbons-opacity"]).toBe(String(config.opacity));
    expect(shellThemeVars(SHELL_THEMES.dark)["mx-ribbons-display"]).toBe(
      "none",
    );
    const shell = buildShellCss();
    expect(shell).not.toContain("--mx-ribbons-drift");
    expect(shell).not.toContain("--mx-ribbons-sheen");
    expect(registry).not.toContain("RIBBONS_ASSET");
    expect(registry).not.toContain("light-metallic-ribbons");
  });
});

describe("v2.6 item 3: home wiring, bitmap retired", () => {
  test("home mounts the lazy canvas under the veil, registry-gated", () => {
    expect(home).toContain(
      '{shellUsesBackdrop("ribbons") && <LightRibbonsCanvasLazy />}',
    );
    expect(shellUsesBackdrop("ribbons")).toBe(true);
    expect(home.indexOf("<LightRibbonsCanvasLazy />")).toBeLessThan(
      home.indexOf('<div className="matrix-veil absolute inset-0" />'),
    );
    expect(home).toContain(
      '{shellUsesBackdrop("rain") && <MatrixRainCanvasLazy />}',
    );
    expect(home).not.toContain("dark:hidden");
    expect(lazy).toContain("{ ssr: false }");
    expect(lazy).toContain('import("./light-ribbons-canvas")');
  });

  test("no bitmap ribbon is left in the page, the CSS or the repo", () => {
    for (const file of [home, css, registry]) {
      expect(file).not.toContain("light-metallic-ribbons");
      expect(file).not.toContain("RibbonsLayer");
    }
    expect(home).not.toContain("<picture");
    expect(home).not.toContain("<img");
    for (const retired of [
      ".matrix-ribbons-layer",
      ".matrix-ribbons-sheen",
      "wm-ribbon-drift",
      "wm-ribbon-sheen",
      "--mx-ribbons-drift",
      "mix-blend-mode: multiply",
    ])
      expect(css).not.toContain(retired);
    const dir = join(ROOT, "public/images/home");
    for (const name of ["avif", "webp"])
      expect(existsSync(join(dir, `light-metallic-ribbons.${name}`))).toBe(
        false,
      );
  });

  test("the canvas is hidden in dark and fades in at the registry opacity", () => {
    expect(css).toMatch(
      /:is\(\.wanmo-shell, \.wanmo-matrix-home\) \.matrix-ribbons-canvas \{\s*display: var\(--mx-ribbons-display, none\);\s*opacity: 0;/,
    );
    expect(css).toMatch(
      /\.matrix-ribbons-canvas\[data-ready="true"\] \{\s*opacity: var\(--mx-ribbons-opacity, 0\.76\);/,
    );
    expect(src).toContain(
      'className="matrix-ribbons-canvas absolute top-0 left-0"',
    );
    expect(src).toContain("aria-hidden");
    const reduced = css.slice(
      css.lastIndexOf("@media (prefers-reduced-motion: reduce)"),
    );
    expect(css).toMatch(
      /\.matrix-ribbons-canvas,\s*:is\(\.wanmo-shell, \.wanmo-matrix-home\) \.matrix-cta \{\s*transition: none;/,
    );
    expect(reduced.length).toBeGreaterThan(0);
  });

  test("the light veil still washes the upper left for the hero copy", () => {
    const veil = css.slice(
      css.indexOf(":is(.wanmo-shell, .wanmo-matrix-home) .matrix-veil {"),
    );
    const body = veil.slice(0, veil.indexOf("\n}"));
    expect(body).toContain("105deg");
    expect(body).toContain(
      "color-mix(in srgb, var(--background) 62%, transparent) 0%",
    );
  });

  test("ink over the brightest single strand stays at 7:1 without the veil", () => {
    const ink = luminance(SHELL_THEMES.light.foreground);
    const page = hexToRgb(SHELL_THEMES.light.background);
    // The most a strand can cover: its alpha ceiling times the canvas opacity.
    const cover = config.strandAlpha[1] * config.opacity;
    expect(config.strandAlpha[0]).toBeGreaterThan(0);
    expect(config.strandAlpha[0]).toBeLessThan(config.strandAlpha[1]);
    for (const checkpoint of checkpoints)
      for (const colour of [
        checkpoint.primary,
        checkpoint.highlight,
        checkpoint.specular,
      ]) {
        const [r, g, b] = mixRgb(page, hexToRgb(colour), cover);
        const hex = `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
        expect((luminance(hex) + 0.05) / (ink + 0.05)).toBeGreaterThanOrEqual(
          7,
        );
      }
  });
});
