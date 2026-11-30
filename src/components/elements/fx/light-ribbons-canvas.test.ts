import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  bundleCentre,
  bundleHalfWidth,
  bundleHues,
  bundleShape,
  clamp01,
  dampFactor,
  effectiveRibbonDpr,
  fiberProfile,
  fiberWander,
  haloCover,
  hexToRgb,
  isCompactField,
  isLowPowerDevice,
  mixRgb,
  RIBBON_COMPACT_BREAKPOINT,
  RIBBON_DPR_CAP_DESKTOP,
  RIBBON_DPR_CAP_MOBILE,
  RIBBON_FRAME_SLACK_MS,
  RIBBON_IDLE_FRAME_MS,
  RIBBON_SCROLL_FRAME_MS,
  RIBBON_SCROLL_SETTLE_MS,
  RIBBON_START_FALLBACK_MS,
  RIBBON_START_IDLE_TIMEOUT_MS,
  ribbonFocus,
  ribbonFrameInterval,
  ribbonHash,
  ribbonPalette,
  ribbonRunMode,
  scheduleRibbonStart,
  scrollNudge,
  scrollProgress,
  shouldPaintRibbonFrame,
  SILK_FIBER_BAND,
  SILK_FIBER_WIDTH_BAND,
  strandBudget,
  validateSilkConfig,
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
      // Electric blue, champagne gold, pale lilac.
      [0, "#005efa", "#d9a441", "#a78bfa"],
      // Cobalt, coral rose-gold, ice silver.
      [0.33, "#2563eb", "#e07a9a", "#93c5fd"],
      // Gulf cyan, emerald mint, pale gold.
      [0.66, "#0284c7", "#0d9488", "#e2c07d"],
      // Royal indigo, rose champagne gold, luminous sky.
      [1, "#1d4ed8", "#c8964b", "#38bdf8"],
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
      highlight: mixRgb(hexToRgb("#d9a441"), hexToRgb("#e07a9a"), 0.5),
      specular: mixRgb(hexToRgb("#a78bfa"), hexToRgb("#93c5fd"), 0.5),
    });
    expect(ribbonPalette(0.495, checkpoints).primary).toEqual(
      mixRgb(hexToRgb("#2563eb"), hexToRgb("#0284c7"), 0.5),
    );
    expect(ribbonPalette(0.83, checkpoints).specular).toEqual(
      mixRgb(hexToRgb("#e2c07d"), hexToRgb("#38bdf8"), (0.83 - 0.66) / 0.34),
    );
    expect(mixRgb([0, 0, 0], [255, 100, 51], 0.5)).toEqual([128, 50, 26]);
  });

  test("every channel of all three hues moves monotonically inside a segment, no hue jump", () => {
    for (const hue of ["primary", "highlight", "specular"] as const)
      for (let i = 0; i < checkpoints.length - 1; i++) {
        const from = checkpoints[i]!;
        const to = checkpoints[i + 1]!;
        const a = hexToRgb(from[hue]);
        const b = hexToRgb(to[hue]);
        let previous = a;
        for (let step = 1; step <= 20; step++) {
          const p = from.at + ((to.at - from.at) * step) / 20;
          const now = ribbonPalette(p, checkpoints)[hue];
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

  test("the scroll target is eased, so a jump in progress is a glide in hue", () => {
    expect(config.damping).toBe(0.06);
    // From the hero stop toward the last one at 30 fps: closer every frame,
    // never past it, and the palette on the way is always a blend.
    let progress = 0;
    let previous = ribbonPalette(0, checkpoints).primary;
    for (let frame = 0; frame < 240; frame++) {
      const next =
        progress +
        (1 - progress) * dampFactor(config.damping, RIBBON_IDLE_FRAME_MS);
      expect(next).toBeGreaterThan(progress);
      expect(next).toBeLessThanOrEqual(1);
      // One 30 fps frame moves the blue channel by a few steps at most.
      const now = ribbonPalette(next, checkpoints).primary;
      expect(Math.abs(now[2] - previous[2])).toBeLessThanOrEqual(8);
      previous = now;
      progress = next;
    }
    expect(progress).toBeGreaterThan(0.999);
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
  test("desktop bundles carry 14-18 fibres, compact ones 9-12", () => {
    const desktop = Array.from({ length: config.bundles.desktop }, (_, i) =>
      strandBudget(config.strands.desktop, i, config.bundles.desktop),
    );
    const compact = Array.from({ length: config.bundles.compact }, (_, i) =>
      strandBudget(config.strands.compact, i, config.bundles.compact),
    );
    expect(desktop).toEqual([14, 15, 17, 18]);
    expect(compact).toEqual([9, 11, 12]);
    expect(SILK_FIBER_BAND).toEqual({ desktop: [14, 18], compact: [9, 12] });
    for (const n of desktop) {
      expect(n).toBeGreaterThanOrEqual(14);
      expect(n).toBeLessThanOrEqual(18);
    }
    for (const n of compact) {
      expect(n).toBeGreaterThanOrEqual(9);
      expect(n).toBeLessThanOrEqual(12);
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
});

describe("v2.6 item 3: when the loop may run", () => {
  test("dark mode stops everything, whatever else is true", () => {
    for (const kind of ["rain", "none"] as const)
      for (const hidden of [true, false])
        for (const reducedMotion of [true, false])
          for (const offscreen of [true, false])
            expect(
              ribbonRunMode({ kind, hidden, offscreen, reducedMotion }),
            ).toBe("stopped");
    expect(shellBackdrop("dark").kind).toBe("rain");
    expect(shellBackdrop("light").kind).toBe("ribbons");
    expect(shellBackdrop(undefined).kind).toBe("ribbons");
  });

  test("a hidden tab or an offscreen canvas stops, a visible light one animates", () => {
    const run = (hidden: boolean, offscreen: boolean) =>
      ribbonRunMode({
        kind: "ribbons",
        hidden,
        offscreen,
        reducedMotion: false,
      });
    expect(run(true, false)).toBe("stopped");
    expect(run(false, true)).toBe("stopped");
    expect(run(true, true)).toBe("stopped");
    expect(run(false, false)).toBe("animate");
  });

  test("reduced motion is one still frame, never the loop", () => {
    for (const hidden of [true, false])
      for (const offscreen of [true, false])
        expect(
          ribbonRunMode({
            kind: "ribbons",
            hidden,
            offscreen,
            reducedMotion: true,
          }),
        ).toBe("static");
    const play = src.slice(
      src.indexOf("const play = () => {"),
      src.indexOf("const resume = () => {"),
    );
    const still = play.slice(
      play.indexOf('if (mode === "static") {'),
      play.indexOf("lastPaint = performance.now();"),
    );
    expect(still).toContain("draw();");
    expect(still).toContain("return;");
    expect(still).not.toContain("requestAnimationFrame");
    // Exactly one place schedules the first frame, after both early exits.
    expect(play.match(/requestAnimationFrame\(/g) ?? []).toHaveLength(1);
    expect(play.indexOf('if (mode === "stopped") return;')).toBeLessThan(
      play.indexOf("requestAnimationFrame("),
    );
    // Nothing brings the loop back under reduced motion: not the tab coming
    // forward, not the canvas scrolling into view.
    expect(src).toMatch(
      /const resume = \(\) => \{\s*if \(rafId === 0 && !reducedQuery\.matches\) play\(\);\s*\};/,
    );
    expect(src.match(/requestAnimationFrame\(/g) ?? []).toHaveLength(2);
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
    expect(cleanup).toContain("viewObserver?.disconnect();");
    expect(cleanup).toContain("if (!started) cancelStart();");
    expect(effect).toMatch(
      /const onVisibilityChange = \(\) => \{\s*if \(document\.hidden\) stop\(\);\s*else resume\(\);/,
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
    // Two fills only: the translucent silk body and the dust motes, both in
    // a palette colour.
    expect(src.match(/ctx\.fill\(\)/g) ?? []).toHaveLength(2);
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
      ["#005efa", "#d9a441", "#a78bfa"],
      ["#2563eb", "#e07a9a", "#93c5fd"],
      ["#0284c7", "#0d9488", "#e2c07d"],
      ["#1d4ed8", "#c8964b", "#38bdf8"],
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
    expect(config.strands.desktop).toEqual([14, 18]);
    expect(config.strands.compact).toEqual([9, 12]);
    expect(config.strandWidth).toEqual([0.65, 1.5]);
    expect(SILK_FIBER_WIDTH_BAND).toEqual([0.65, 1.5]);
    expect(config.damping).toBe(0.06);
    // Visible, and inside the contrast budget (see the 7:1 tests below).
    expect(config.opacity).toBeGreaterThanOrEqual(0.4);
    expect(config.opacity).toBeLessThanOrEqual(0.5);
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
      "config.halo.alpha",
      "config.halo.scales",
      "config.microPhase",
      "config.crest.color",
      "config.crest.lanes",
      "config.crest.width",
      "config.crest.alpha",
      "config.crest.span",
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
      /\.matrix-ribbons-canvas\[data-ready="true"\] \{\s*opacity: var\(--mx-ribbons-opacity, 0\.48\);/,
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
});

const FRAME_60 = 1000 / 60;
const NEVER = Number.NEGATIVE_INFINITY;

/** WCAG contrast of the ink over `hex` laid on the page at `cover`. */
function inkContrastOver(hex: string, cover: number): number {
  const page = hexToRgb(SHELL_THEMES.light.background);
  const [r, g, b] = mixRgb(page, hexToRgb(hex), cover);
  const mixed = `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
  return (
    (luminance(mixed) + 0.05) /
    (luminance(SHELL_THEMES.light.foreground) + 0.05)
  );
}

const everyHue = checkpoints.flatMap((c) => [
  c.primary,
  c.highlight,
  c.specular,
]);

describe("Wave-4 1.1: the frame gate, 30 fps drifting and 60 fps scrolling", () => {
  test("the intervals are the spec's: 33.3 ms idle, 16 ms for 450 ms after a scroll", () => {
    expect(RIBBON_IDLE_FRAME_MS).toBe(33.3);
    expect(RIBBON_SCROLL_FRAME_MS).toBe(16);
    expect(RIBBON_SCROLL_SETTLE_MS).toBe(450);
    expect(ribbonFrameInterval(10_000, NEVER)).toBe(33.3);
    expect(ribbonFrameInterval(10_000, 10_000)).toBe(16);
    expect(ribbonFrameInterval(10_000, 9_550)).toBe(16);
    expect(ribbonFrameInterval(10_000, 9_549)).toBe(33.3);
    // A scroll stamped after the frame's own timestamp is an active scroll.
    expect(ribbonFrameInterval(10_000, 10_004)).toBe(16);
  });

  test("idle: a 60 Hz display paints every second frame, never two in a row", () => {
    expect(shouldPaintRibbonFrame(1000 + FRAME_60, 1000, NEVER)).toBe(false);
    expect(shouldPaintRibbonFrame(1000 + 2 * FRAME_60, 1000, NEVER)).toBe(true);
    expect(shouldPaintRibbonFrame(1000 + 30, 1000, NEVER)).toBe(false);
    expect(shouldPaintRibbonFrame(1000, 1000, NEVER)).toBe(false);
    // The browser's 0.1 ms clock reads two frames as 33.2 to 33.4 ms.
    for (const measured of [33.2, 33.3, 33.4])
      expect(shouldPaintRibbonFrame(1000 + measured, 1000, NEVER)).toBe(true);
    // The slack is a hair, far less than a frame at any refresh rate.
    expect(RIBBON_FRAME_SLACK_MS).toBeLessThanOrEqual(1);
    expect(RIBBON_FRAME_SLACK_MS).toBeLessThan(1000 / 240);
  });

  test("a simulated loop paints 30 times a second idle at 60, 90 and 120 Hz", () => {
    for (const hz of [60, 90, 120]) {
      let lastPaint = 0;
      let paints = 0;
      let shortest = Number.POSITIVE_INFINITY;
      for (let tick = 1; tick <= hz * 4; tick++) {
        const now = (tick * 1000) / hz;
        if (!shouldPaintRibbonFrame(now, lastPaint, NEVER)) continue;
        shortest = Math.min(shortest, now - lastPaint);
        lastPaint = now;
        paints++;
      }
      expect(paints / 4).toBeCloseTo(30, 0);
      expect(shortest).toBeGreaterThanOrEqual(33.3);
    }
  });

  test("scrolling lifts it to 60 fps, and it settles back to 30 after 450 ms", () => {
    const scrolledAt = 5000;
    let lastPaint = scrolledAt;
    // Frame numbers (60 Hz ticks after the scroll) that were painted.
    const painted: number[] = [];
    for (let tick = 1; tick <= 120; tick++) {
      const now = scrolledAt + tick * FRAME_60;
      if (!shouldPaintRibbonFrame(now, lastPaint, scrolledAt)) continue;
      lastPaint = now;
      painted.push(tick);
    }
    // 450 ms is 27 frames at 60 Hz: every one of them is painted.
    expect(painted.slice(0, 27)).toEqual(
      Array.from({ length: 27 }, (_, i) => i + 1),
    );
    // After the window, every second frame only.
    const settled = painted.filter((tick) => tick > 30);
    for (let i = 1; i < settled.length; i++)
      expect(settled[i]! - settled[i - 1]!).toBe(2);
    expect(settled.length).toBeGreaterThan(20);
    // A 120 Hz display is held to 60 while scrolling, too.
    expect(shouldPaintRibbonFrame(5000 + 1000 / 120, 5000, 5000)).toBe(false);
    expect(shouldPaintRibbonFrame(5000 + 2000 / 120, 5000, 5000)).toBe(true);
  });

  test("the loop gates every frame and the scroll handler only stamps a time", () => {
    const frame = src.slice(
      src.indexOf("const frame = (now: number) => {"),
      src.indexOf("const stop = () => {"),
    );
    const gate = frame.indexOf(
      "if (!shouldPaintRibbonFrame(now, lastPaint, lastScrollAt)) return;",
    );
    expect(gate).toBeGreaterThan(-1);
    expect(gate).toBeLessThan(frame.indexOf("draw();"));
    expect(gate).toBeLessThan(frame.indexOf("lastPaint = now;"));
    // The easing runs on the real time since the last paint, so 30 fps and
    // 60 fps flow at the same speed.
    expect(frame).toContain(
      "const dt = Math.min(now - lastPaint, MAX_FRAME_MS);",
    );
    const handler = src.slice(
      src.indexOf("const onScroll = () => {"),
      src.indexOf("const onVisibilityChange"),
    );
    expect(handler).toContain("lastScrollAt = now;");
    expect(src).toContain("let lastScrollAt = Number.NEGATIVE_INFINITY;");
  });
});

describe("Wave-4 1.1: device pixel ratio caps", () => {
  test("phones stop at 1.5, desktops at 2", () => {
    expect(RIBBON_DPR_CAP_MOBILE).toBe(1.5);
    expect(RIBBON_DPR_CAP_DESKTOP).toBe(2);
    // Phones: 2x and 3x panels both draw at 1.5.
    expect(effectiveRibbonDpr(3, 390)).toBe(1.5);
    expect(effectiveRibbonDpr(2, 414)).toBe(1.5);
    expect(effectiveRibbonDpr(2.625, 767)).toBe(1.5);
    expect(effectiveRibbonDpr(1.25, 600)).toBe(1.25);
    expect(effectiveRibbonDpr(1, 360)).toBe(1);
    // The breakpoint itself is desktop: Retina and 4K at 2, never more.
    expect(effectiveRibbonDpr(3, 768)).toBe(2);
    expect(effectiveRibbonDpr(2, 1440)).toBe(2);
    expect(effectiveRibbonDpr(2.5, 2560)).toBe(2);
    expect(effectiveRibbonDpr(4, 3840)).toBe(2);
    expect(effectiveRibbonDpr(1.5, 1920)).toBe(1.5);
    expect(effectiveRibbonDpr(1, 3840)).toBe(1);
  });

  test("a missing or broken ratio is 1, and the cap holds across the range", () => {
    for (const broken of [undefined, 0, -2, Number.NaN])
      for (const width of [390, 1440])
        expect(effectiveRibbonDpr(broken, width)).toBe(1);
    expect(effectiveRibbonDpr(Number.POSITIVE_INFINITY, 390)).toBe(1.5);
    for (let dpr = 0.5; dpr <= 5; dpr += 0.25) {
      expect(effectiveRibbonDpr(dpr, 390)).toBeLessThanOrEqual(1.5);
      expect(effectiveRibbonDpr(dpr, 1440)).toBeLessThanOrEqual(2);
      expect(effectiveRibbonDpr(dpr, 390)).toBeLessThanOrEqual(
        effectiveRibbonDpr(dpr, 1440),
      );
    }
  });

  test("the backing store is sized from the capped ratio of the current viewport", () => {
    const resize = src.slice(
      src.indexOf("const resize = () => {"),
      src.indexOf("const traceSamples"),
    );
    expect(resize).toContain(
      "const dpr = effectiveRibbonDpr(window.devicePixelRatio, width);",
    );
    expect(resize.indexOf("width = window.innerWidth;")).toBeLessThan(
      resize.indexOf("effectiveRibbonDpr("),
    );
    expect(resize).toContain("canvas.width = Math.round(width * dpr);");
    expect(resize).toContain("canvas.height = Math.round(height * dpr);");
    expect(src).not.toContain("RIBBON_MAX_DPR");
  });
});

describe("Wave-4 1.1: the first frame waits for an idle main thread", () => {
  type Call = { kind: string; ms?: number; timeout?: number; handle?: number };

  function fakeHost(withIdle: boolean) {
    const calls: Call[] = [];
    const queued: (() => void)[] = [];
    const host = {
      setTimeout(callback: () => void, ms: number) {
        calls.push({ kind: "setTimeout", ms });
        queued.push(callback);
        return 41;
      },
      clearTimeout(handle: number) {
        calls.push({ kind: "clearTimeout", handle });
      },
      ...(withIdle && {
        requestIdleCallback(
          callback: () => void,
          options?: { timeout: number },
        ) {
          calls.push({
            kind: "requestIdleCallback",
            timeout: options?.timeout,
          });
          queued.push(callback);
          return 7;
        },
        cancelIdleCallback(handle: number) {
          calls.push({ kind: "cancelIdleCallback", handle });
        },
      }),
    };
    return { host, calls, queued };
  }

  test("requestIdleCallback with a 300 ms timeout, and nothing runs before it fires", () => {
    expect(RIBBON_START_IDLE_TIMEOUT_MS).toBe(300);
    const { host, calls, queued } = fakeHost(true);
    let started = 0;
    const cancel = scheduleRibbonStart(host, () => started++);
    expect(calls).toEqual([{ kind: "requestIdleCallback", timeout: 300 }]);
    expect(started).toBe(0);
    queued[0]!();
    expect(started).toBe(1);
    cancel();
    expect(calls.at(-1)).toEqual({ kind: "cancelIdleCallback", handle: 7 });
  });

  test("without requestIdleCallback (Safari), a 120 ms timer", () => {
    expect(RIBBON_START_FALLBACK_MS).toBe(120);
    const { host, calls, queued } = fakeHost(false);
    let started = 0;
    const cancel = scheduleRibbonStart(host, () => started++);
    expect(calls).toEqual([{ kind: "setTimeout", ms: 120 }]);
    expect(started).toBe(0);
    queued[0]!();
    expect(started).toBe(1);
    cancel();
    expect(calls.at(-1)).toEqual({ kind: "clearTimeout", handle: 41 });
  });

  test("the effect sizes, draws and listens only inside the deferred start", () => {
    const effect = src.slice(src.indexOf("useEffect(() => {"));
    const start = effect.slice(
      effect.indexOf("const start = () => {"),
      effect.indexOf("const cancelStart"),
    );
    expect(effect).toContain(
      "const cancelStart = scheduleRibbonStart(window, start);",
    );
    for (const deferred of [
      "resize();",
      "play();",
      'canvas.dataset.ready = "true";',
      'window.addEventListener("scroll", onScroll, { passive: true });',
      "new IntersectionObserver(onIntersection)",
      "viewObserver.observe(canvas);",
    ])
      expect(start).toContain(deferred);
    // Outside start(), the effect body calls none of them.
    const outside = effect.replace(start, "");
    expect(outside).not.toMatch(/^ {4}(resize|play|draw|rebuild)\(\);/m);
    expect(lazy).toContain("{ ssr: false }");
  });

  test("an offscreen canvas stops the loop and coming back resumes it", () => {
    expect(src).toMatch(
      /offscreen = !entry\.isIntersecting;\s*if \(offscreen\) stop\(\);\s*else resume\(\);/,
    );
    const play = src.slice(
      src.indexOf("const play = () => {"),
      src.indexOf("const resume = () => {"),
    );
    expect(play).toContain("offscreen,");
    expect(play).toContain("hidden: document.hidden,");
  });
});

describe("Wave-4 1.1: the three-layer silk model", () => {
  test("the registry entry is a valid silk configuration", () => {
    expect(validateSilkConfig(config)).toEqual([]);
  });

  test("validation names what is wrong with a broken entry", () => {
    const broken = (over: Partial<RibbonsBackdrop>) =>
      validateSilkConfig({ ...config, ...over });
    expect(
      broken({ strands: { desktop: [18, 26], compact: [9, 12] } }),
    ).toContain("strands.desktop: inside 14-18");
    expect(
      broken({ strands: { desktop: [14, 18], compact: [6, 12] } }),
    ).toContain("strands.compact: inside 9-12");
    expect(broken({ strands: { desktop: [14, 14], compact: [9, 9] } })).toEqual(
      [],
    );
    expect(broken({ strandWidth: [0.75, 1.65] })).toContain(
      "strandWidth: inside 0.65-1.5px",
    );
    expect(broken({ strandAlpha: [0.5, 0.2] })).toContain(
      "strandAlpha: 0 < faintest < brightest <= 1",
    );
    expect(broken({ halo: { scales: [1], alpha: 0.05 } })).toContain(
      "halo: at least two bands for a soft edge",
    );
    expect(broken({ halo: { scales: [0.6, 1.2], alpha: 0.05 } })).toContain(
      "halo: band scales positive, widest first",
    );
    // An opaque body would be a block, not a sheer cloth.
    expect(broken({ halo: { scales: [1.5, 1], alpha: 0.6 } })).toContain(
      "halo: translucent (stacked alpha at most 0.4)",
    );
    expect(broken({ crest: { ...config.crest, lanes: [1.4] } })).toContain(
      "crest.lanes: inside the bundle (-1 to 1)",
    );
    expect(broken({ crest: { ...config.crest, color: "white" } })).toContain(
      "crest.color: #rrggbb",
    );
    expect(broken({ crest: { ...config.crest, lanes: [] } })).toContain(
      "crest.lanes: inside the bundle (-1 to 1)",
    );
    expect(broken({ checkpoints: checkpoints.slice(0, 3) })).toEqual([
      "checkpoints: exactly four stops",
      "checkpoints: first at 0, last at 1",
    ]);
    expect(broken({ checkpoints: [...checkpoints].reverse() })).toContain(
      "checkpoints: ascending",
    );
    expect(
      broken({
        checkpoints: checkpoints.map((c, i) =>
          i === 2 ? { ...c, highlight: "teal" } : c,
        ),
      }),
    ).toContain("checkpoints: three #rrggbb hues each");
    expect(broken({ damping: 1 })).toContain("damping: 0 to 1");
    expect(broken({ opacity: 0 })).toContain("opacity: 0 to 1");
    expect(broken({ microPhase: 0.2 })).toContain("microPhase: 0 to 0.01");
  });

  test("layer 1: a soft translucent body, drawn under the fibres", () => {
    expect(config.halo.scales.length).toBeGreaterThanOrEqual(3);
    // Wider than the fibres themselves, so it reads as cloth around them.
    expect(config.halo.scales[0]!).toBeGreaterThan(1.2);
    expect(haloCover(config.halo)).toBeCloseTo(
      1 - (1 - config.halo.alpha) ** config.halo.scales.length,
      12,
    );
    expect(haloCover(config.halo)).toBeGreaterThan(0.15);
    expect(haloCover(config.halo)).toBeLessThan(0.4);
    expect(haloCover({ scales: [], alpha: 0.5 })).toBe(0);
    const draw = src.slice(
      src.indexOf("const draw = () => {"),
      src.indexOf("const frame = (now: number) => {"),
    );
    const body = draw.indexOf(
      "for (const scale of config.halo.scales) fillBand(scale);",
    );
    const fibres = draw.indexOf("for (let s = 0; s < strands; s++) {");
    const ridge = draw.indexOf('ctx.globalCompositeOperation = "lighter";');
    expect(body).toBeGreaterThan(-1);
    expect(body).toBeLessThan(fibres);
    expect(fibres).toBeLessThan(ridge);
    expect(draw).toContain("ctx.globalAlpha = config.halo.alpha;");
  });

  test("layer 1: every bundle carries the checkpoint's three hues, each from its own start", () => {
    const palette = ribbonPalette(0, checkpoints);
    const blue = hexToRgb("#005efa");
    const gold = hexToRgb("#d9a441");
    const lilac = hexToRgb("#a78bfa");
    expect(bundleHues(palette, 0)).toEqual([blue, gold, lilac]);
    expect(bundleHues(palette, 1)).toEqual([gold, lilac, blue]);
    expect(bundleHues(palette, 2)).toEqual([lilac, blue, gold]);
    expect(bundleHues(palette, 3)).toEqual(bundleHues(palette, 0));
    // The four desktop bundles show all three body colours, brand blue twice.
    const bodies = Array.from(
      { length: config.bundles.desktop },
      (_, i) => bundleHues(palette, i)[0],
    );
    expect(new Set(bodies.map(String)).size).toBe(3);
    expect(bodies.filter((b) => String(b) === String(blue))).toHaveLength(2);
    for (let i = 0; i < 6; i++)
      expect(new Set(bundleHues(palette, i).map(String)).size).toBe(3);
  });

  test("layer 2: fibres breathe in alpha and width across the bundle, smoothly", () => {
    for (const time of [0, 2.4, 77])
      for (const phase of [0, 1.3, 4.8]) {
        let previous = fiberProfile(-1, phase, time);
        for (let lane = -1; lane <= 1.0001; lane += 0.02) {
          const now = fiberProfile(lane, phase, time);
          for (const value of [now.alpha, now.width]) {
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThanOrEqual(1);
          }
          // Neighbouring lanes differ a little, never in a jump.
          expect(Math.abs(now.alpha - previous.alpha)).toBeLessThan(0.08);
          expect(Math.abs(now.width - previous.width)).toBeLessThan(0.08);
          previous = now;
        }
      }
    // Not flat: across one bundle both alpha and width really vary.
    const lanes = Array.from({ length: 17 }, (_, i) => i / 8 - 1);
    const alphas = lanes.map((lane) => fiberProfile(lane, 0.7, 3).alpha);
    const widths = lanes.map((lane) => fiberProfile(lane, 0.7, 3).width);
    expect(Math.max(...alphas) - Math.min(...alphas)).toBeGreaterThan(0.3);
    expect(Math.max(...widths) - Math.min(...widths)).toBeGreaterThan(0.3);
    // The cloth thins toward its edges: the brightest an edge fibre can be
    // is dimmer than the brightest a centre fibre can be.
    const peak = (lane: number) =>
      Math.max(
        ...Array.from(
          { length: 200 },
          (_, i) => fiberProfile(lane, 0, i * 0.1).alpha,
        ),
      );
    expect(peak(1)).toBeLessThan(peak(0) * 0.7);
    expect(peak(-1)).toBeCloseTo(peak(1), 2);
    // And it moves: the same fibre is not the same a moment later.
    expect(fiberProfile(0.3, 1, 0)).not.toEqual(fiberProfile(0.3, 1, 2));
  });

  test("layer 2: each fibre wanders on its own micro phase, by a few pixels at most", () => {
    for (let u = 0; u <= 1; u += 0.1)
      for (const seed of [0, 0.31, 0.99]) {
        const offset = fiberWander(u, seed, 12.5);
        expect(offset).toBeGreaterThanOrEqual(-1);
        expect(offset).toBeLessThanOrEqual(1);
      }
    // Two neighbours with different seeds are not parallel copies.
    const a = Array.from({ length: 13 }, (_, k) => fiberWander(k / 12, 0.2, 5));
    const b = Array.from({ length: 13 }, (_, k) => fiberWander(k / 12, 0.6, 5));
    expect(a).not.toEqual(b);
    expect(a.some((value, k) => Math.sign(value) !== Math.sign(b[k]!))).toBe(
      true,
    );
    // Deterministic: a still frame never flickers between draws.
    expect(fiberWander(0.4, 0.2, 5)).toBe(fiberWander(0.4, 0.2, 5));
    // The wander is hair-fine against the bundle: under 4 px at 1080p.
    expect(config.microPhase * 1080).toBeLessThan(4);
    expect(config.microPhase).toBeGreaterThan(0);
    expect(config.microPhase).toBeLessThan(config.spread / 10);
    expect(src).toContain("wander * fiberWander(us[k] ?? 0, seed, time)");
  });

  test("layer 3: the specular ridge is near-white, crisp and the only additive paint", () => {
    const [r, g, b] = hexToRgb(config.crest.color);
    // Near-white with a warm (champagne) cast: red >= green >= blue.
    expect(luminance(config.crest.color)).toBeGreaterThan(0.9);
    expect(r).toBeGreaterThanOrEqual(g);
    expect(g).toBeGreaterThanOrEqual(b);
    expect(config.crest.width).toBeGreaterThanOrEqual(0.8);
    expect(config.crest.width).toBeLessThanOrEqual(1.5);
    expect(config.crest.alpha).toBeGreaterThanOrEqual(0.8);
    expect(config.crest.lanes.length).toBeGreaterThanOrEqual(2);
    for (const lane of config.crest.lanes)
      expect(Math.abs(lane)).toBeLessThan(1);

    // `lighter` adds alpha as well as colour, so a coloured additive stroke
    // would darken the white page. It is switched on once, with the stroke
    // style already the ridge colour, and switched off before anything else.
    expect(
      src.match(/globalCompositeOperation = "lighter"/g) ?? [],
    ).toHaveLength(1);
    expect(
      src.match(/globalCompositeOperation = "source-over"/g) ?? [],
    ).toHaveLength(1);
    const ridge = src.slice(
      src.indexOf("const lit = ctx.createLinearGradient("),
      src.indexOf('ctx.globalCompositeOperation = "source-over";'),
    );
    expect(ridge).toContain("ctx.strokeStyle = lit;");
    expect(ridge.indexOf("ctx.strokeStyle = lit;")).toBeLessThan(
      ridge.indexOf('ctx.globalCompositeOperation = "lighter";'),
    );
    const stops = ridge.match(/lit\.addColorStop\([^;]+;/g) ?? [];
    expect(stops.length).toBeGreaterThanOrEqual(3);
    for (const stop of stops) expect(stop).toContain("rgba(crestColour,");
    expect(ridge).not.toContain("ctx.fill");
    expect(ridge).not.toContain("palette.");
    expect(src).toContain("const crestColour = hexToRgb(config.crest.color);");
  });
});

describe("Wave-4 1.1: no dark pixel, ink at 7:1 over anything the canvas can paint", () => {
  test("a fully opaque stack of any hue still leaves ink at 7:1", () => {
    // Layers stack (body, fibres, two bundles crossing, a twist where every
    // fibre meets), and the canvas alpha saturates at 1. The canvas opacity
    // is then the most any pixel can be covered, whatever the frame.
    expect(SHELL_THEMES.light.background).toBe("#f7faff");
    for (const hue of [...everyHue, config.crest.color])
      expect(inkContrastOver(hue, config.opacity)).toBeGreaterThanOrEqual(7);
    // With real margin on the darkest hue, not a rounding pass.
    expect(
      Math.min(...everyHue.map((hue) => inkContrastOver(hue, config.opacity))),
    ).toBeGreaterThan(7.2);
  });

  test("the worst pixel is a pale tint, far from a dark block", () => {
    const page = hexToRgb(SHELL_THEMES.light.background);
    for (const hue of everyHue) {
      const [r, g, b] = mixRgb(page, hexToRgb(hue), config.opacity);
      const hex = `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
      expect(luminance(hex)).toBeGreaterThan(0.38);
    }
  });

  test("the body plus its brightest fibre, the common case, sits well above 7:1", () => {
    const stacked =
      1 - (1 - haloCover(config.halo)) * (1 - config.strandAlpha[1]);
    expect(stacked).toBeLessThan(1);
    expect(config.strandAlpha[0]).toBeGreaterThan(0);
    expect(config.strandAlpha[0]).toBeLessThan(config.strandAlpha[1]);
    for (const hue of everyHue)
      expect(
        inkContrastOver(hue, stacked * config.opacity),
      ).toBeGreaterThanOrEqual(7.5);
  });

  test("the hue hand-over is lifted toward the ridge colour, never a dull mix", () => {
    expect(src).toContain(
      "mixRgb(mixRgb(from, to, 0.5), crestColour, SILK_BRIDGE_LIFT);",
    );
    // Straight blue-to-gold meets in grey; the lifted bridge is paler than
    // both of its neighbours.
    const blue = hexToRgb("#005efa");
    const gold = hexToRgb("#d9a441");
    const bridge = mixRgb(
      mixRgb(blue, gold, 0.5),
      hexToRgb(config.crest.color),
      0.55,
    );
    const hex = (c: readonly number[]) =>
      `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
    expect(luminance(hex(bridge))).toBeGreaterThan(luminance("#d9a441"));
    expect(luminance(hex(bridge))).toBeGreaterThan(luminance("#005efa"));
  });
});
