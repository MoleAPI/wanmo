"use client";

import {
  shellBackdrop,
  type RibbonCheckpoint,
  type RibbonsBackdrop,
  type ShellBackdropKind,
} from "@/lib/theme/shell-themes";
import { useTheme } from "next-themes";
import { useEffect, useRef } from "react";

/**
 * Light-mode home backdrop (spec v2.6 item 3): silk metallic ribbon bundles
 * drawn live as vector strokes on a TRANSPARENT canvas over the ice-white
 * page, so they stay sharp at any resolution (the raster they replace was
 * 1376x768 stretched over 4K). Nothing here ever fills the canvas: no dark
 * pixel can appear behind the content.
 *
 * Every knob of the look (checkpoint colours, bundle and strand counts,
 * widths, speed, amplitude, dust) is `SHELL_THEMES.light.backdrop` in
 * shell-themes.ts. This file owns only geometry and the frame loop.
 */

/** Device pixels per CSS pixel are capped here (4K and Retina stay crisp,
 *  a 3x phone does not pay for pixels nobody can resolve). */
export const RIBBON_MAX_DPR = 2.5;
/** Below this viewport width the strand budget drops to `compact`. */
export const RIBBON_COMPACT_BREAKPOINT = 768;
/** At most this many logical cores counts as a low-power device. */
export const RIBBON_LOW_POWER_CORES = 4;

/** Curve samples per strand, joined as cubic Beziers. */
const SAMPLES = 13;
/** The curves run a little past both edges so no strand end is ever seen. */
const U_START = -0.06;
const U_SPAN = 1.12;
/** One frame at 60 fps; `damping` in the registry is per this interval. */
const FRAME_MS = 1000 / 60;
/** A longer gap (tab switch, breakpoint) advances the flow by this at most. */
const MAX_FRAME_MS = 64;
/** Scroll speed (px/ms) that reaches the full `scrollNudge`. */
const NUDGE_FULL_SPEED = 3;
const GOLDEN_ANGLE = 2.399963;
const TAU = Math.PI * 2;

export type Rgb = readonly [r: number, g: number, b: number];
export type RibbonPalette = { primary: Rgb; highlight: Rgb; specular: Rgb };
export type RibbonRunMode = "stopped" | "static" | "animate";

type NavigatorLike = {
  hardwareConcurrency?: number;
  connection?: { saveData?: boolean };
};

/** Clamp to [0, 1]; anything not a number is 0. */
export function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function hexToRgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

/** The two checkpoints around `p` and how far between them `p` sits. */
function checkpointSpan(p: number, checkpoints: readonly RibbonCheckpoint[]) {
  const progress = clamp01(p);
  const first = checkpoints[0];
  if (!first) throw new Error("Ribbons need at least one checkpoint");
  let from = first;
  let to = first;
  for (const checkpoint of checkpoints) {
    to = checkpoint;
    if (checkpoint.at >= progress) break;
    from = checkpoint;
  }
  const width = to.at - from.at;
  const t = width > 0 ? clamp01((progress - from.at) / width) : 0;
  return { from, to, t };
}

/** The strand colours at scroll progress `p` (clamped to [0, 1]). */
export function ribbonPalette(
  p: number,
  checkpoints: readonly RibbonCheckpoint[],
): RibbonPalette {
  const { from, to, t } = checkpointSpan(p, checkpoints);
  return {
    primary: mixRgb(hexToRgb(from.primary), hexToRgb(to.primary), t),
    highlight: mixRgb(hexToRgb(from.highlight), hexToRgb(to.highlight), t),
    specular: mixRgb(hexToRgb(from.specular), hexToRgb(to.specular), t),
  };
}

/** Where the bundles meet at scroll progress `p`, as viewport fractions. */
export function ribbonFocus(
  p: number,
  checkpoints: readonly RibbonCheckpoint[],
): readonly [x: number, y: number] {
  const { from, to, t } = checkpointSpan(p, checkpoints);
  return [
    from.focus[0] + (to.focus[0] - from.focus[0]) * t,
    from.focus[1] + (to.focus[1] - from.focus[1]) * t,
  ];
}

/** Normalized scroll progress; a page that cannot scroll sits at 0. */
export function scrollProgress(scrollY: number, maxScroll: number): number {
  if (!(maxScroll > 0)) return 0;
  return clamp01(scrollY / maxScroll);
}

export function ribbonDpr(devicePixelRatio: number | undefined): number {
  return Math.min(devicePixelRatio || 1, RIBBON_MAX_DPR);
}

/** Few cores or the data-saver preference: draw the lighter field. */
export function isLowPowerDevice(nav: NavigatorLike | undefined): boolean {
  if (!nav) return false;
  if (nav.connection?.saveData) return true;
  return (
    typeof nav.hardwareConcurrency === "number" &&
    nav.hardwareConcurrency <= RIBBON_LOW_POWER_CORES
  );
}

/** Phones and low-power devices get the compact bundle and strand budget. */
export function isCompactField(
  viewportWidth: number,
  lowPower: boolean,
): boolean {
  return lowPower || viewportWidth < RIBBON_COMPACT_BREAKPOINT;
}

/** Strands of bundle `index` of `count`: the range spread evenly across the
 *  bundles, so they differ in weight instead of repeating one ribbon. */
export function strandBudget(
  range: readonly [min: number, max: number],
  index: number,
  count: number,
): number {
  const [min, max] = range;
  if (count <= 1) return max;
  return Math.round(min + (max - min) * clamp01(index / (count - 1)));
}

/**
 * What the loop may do right now. A mode that does not paint ribbons (dark:
 * the rain) stops everything. Reduced motion gets one still frame, drawn on
 * mount and on resize and never animated. A background tab stops, and
 * resumes when it is visible again.
 */
export function ribbonRunMode(state: {
  kind: ShellBackdropKind;
  hidden: boolean;
  reducedMotion: boolean;
}): RibbonRunMode {
  if (state.kind !== "ribbons") return "stopped";
  if (state.reducedMotion) return "static";
  return state.hidden ? "stopped" : "animate";
}

/** `lerp` is the easing per 60 fps frame; this is the same easing over
 *  `dtMs`, so a 120 Hz screen and a dropped frame settle at the same pace. */
export function dampFactor(lerp: number, dtMs: number): number {
  return 1 - Math.pow(1 - clamp01(lerp), Math.max(0, dtMs) / FRAME_MS);
}

/** Extra phase speed for a scroll velocity (px/ms), never above `max`. */
export function scrollNudge(velocity: number, max: number): number {
  if (!Number.isFinite(velocity)) return 0;
  const strength = clamp01(Math.abs(velocity) / NUDGE_FULL_SPEED);
  return Math.sign(velocity) * strength * max;
}

/** Deterministic value in [0, 1) for a pair of integers: the field is the
 *  same on every load and a still frame never flickers between draws. */
export function ribbonHash(a: number, b: number): number {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

type BundleShape = {
  /** Tilt through the focus; alternating signs make the bundles cross. */
  slope: number;
  /** Vertical offset from the focus, in viewport heights. */
  offset: number;
  frequency: readonly [number, number];
  phase: number;
  /** Half-twists across the viewport: where the strands pinch and cross. */
  twist: number;
  /** This bundle's share of the registry `spread`. */
  girth: number;
  /** Odd bundles run their gradient the other way. */
  mirrored: boolean;
};

export function bundleShape(index: number, count: number): BundleShape {
  const centred = index - (count - 1) / 2;
  return {
    slope: (index % 2 === 0 ? -1 : 1) * (0.16 + 0.09 * index),
    offset: centred * 0.06,
    frequency: [0.55 + 0.17 * index, 1.3 + 0.23 * index],
    phase: index * GOLDEN_ANGLE,
    twist: 1.1 + 0.35 * index,
    girth: 1 - 0.1 * index,
    mirrored: index % 2 === 1,
  };
}

/** Centre line of a bundle at `u` (0 left edge, 1 right edge), in viewport
 *  heights from the top: a tilted line through the focus plus two harmonics. */
export function bundleCentre(
  shape: BundleShape,
  u: number,
  time: number,
  focus: readonly [number, number],
  amplitude: number,
): number {
  const [f1, f2] = shape.frequency;
  return (
    focus[1] +
    shape.offset +
    shape.slope * (u - focus[0]) +
    amplitude *
      (Math.sin(TAU * f1 * u + shape.phase + time) +
        0.45 * Math.sin(TAU * f2 * u + shape.phase * 1.7 - time * 0.6))
  );
}

/** Signed half-width of a bundle at `u`, in viewport heights. It passes
 *  through zero where the ribbon twists, so the strands cross there. */
export function bundleHalfWidth(
  shape: BundleShape,
  u: number,
  time: number,
  spread: number,
): number {
  return (
    spread *
    shape.girth *
    0.5 *
    (0.22 +
      0.78 * Math.cos(Math.PI * shape.twist * u + shape.phase + time * 0.35))
  );
}

function rgba(color: Rgb, alpha: number): string {
  return `rgba(${color[0]},${color[1]},${color[2]},${alpha})`;
}

export function LightRibbonsCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const resolvedTheme = useTheme().resolvedTheme;

  useEffect(() => {
    // A mode whose registry backdrop is not ribbons (dark: the rain) never
    // paints them (the canvas is display:none there, shell-themes.ts), so no
    // context, loop or listeners until the theme is light again. The cleanup
    // of the previous run has already cancelled the frame.
    const backdrop = shellBackdrop(resolvedTheme);
    if (backdrop.kind !== "ribbons") return;
    const config: RibbonsBackdrop = backdrop;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const lowPower = isLowPowerDevice(navigator);

    let width = 0;
    let height = 0;
    let maxScroll = 0;
    let bundles: { shape: BundleShape; strands: number }[] = [];
    let dust = 0;
    let rafId = 0;
    let lastFrame = 0;
    let time = 0;
    let progress = 0;
    let targetProgress = 0;
    let nudge = 0;
    let targetNudge = 0;
    let lastScrollY = 0;
    let lastScrollAt = 0;
    let startHandle = 0;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    let dprQuery: MediaQueryList | undefined;
    let pageObserver: ResizeObserver | undefined;

    // Reused every frame: the loop allocates nothing but gradient objects.
    const centreY = new Float32Array(SAMPLES);
    const halfWidth = new Float32Array(SAMPLES);
    const xs = new Float32Array(SAMPLES);
    const ys = new Float32Array(SAMPLES);

    // Layout is read here only (resize, and when the page grows or shrinks),
    // never in the scroll handler or the frame.
    const measurePage = () => {
      maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      targetProgress = scrollProgress(window.scrollY, maxScroll);
    };

    const resize = () => {
      const dpr = ribbonDpr(window.devicePixelRatio);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      const compact = isCompactField(width, lowPower);
      const count = compact ? config.bundles.compact : config.bundles.desktop;
      const range = compact ? config.strands.compact : config.strands.desktop;
      bundles = Array.from({ length: count }, (_, index) => ({
        shape: bundleShape(index, count),
        strands: strandBudget(range, index, count),
      }));
      dust = compact ? Math.round(config.dust / 2) : config.dust;
      for (let k = 0; k < SAMPLES; k++) {
        xs[k] = (U_START + (U_SPAN * k) / (SAMPLES - 1)) * width;
      }
      measurePage();
    };

    /** Stroke the sampled curve as a Catmull-Rom spline in cubic Beziers. */
    const strokeSamples = () => {
      ctx.beginPath();
      ctx.moveTo(xs[0] ?? 0, ys[0] ?? 0);
      for (let k = 0; k < SAMPLES - 1; k++) {
        const before = Math.max(k - 1, 0);
        const after = Math.min(k + 2, SAMPLES - 1);
        const x1 = xs[k] ?? 0;
        const y1 = ys[k] ?? 0;
        const x2 = xs[k + 1] ?? 0;
        const y2 = ys[k + 1] ?? 0;
        ctx.bezierCurveTo(
          x1 + (x2 - (xs[before] ?? 0)) / 6,
          y1 + (y2 - (ys[before] ?? 0)) / 6,
          x2 - ((xs[after] ?? 0) - x1) / 6,
          y2 - ((ys[after] ?? 0) - y1) / 6,
          x2,
          y2,
        );
      }
      ctx.stroke();
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const palette = ribbonPalette(progress, config.checkpoints);
      const focus = ribbonFocus(progress, config.checkpoints);
      const [minWidth, maxWidth] = config.strandWidth;
      const [minAlpha, maxAlpha] = config.strandAlpha;

      for (let b = 0; b < bundles.length; b++) {
        const bundle = bundles[b];
        if (!bundle) continue;
        const { shape, strands } = bundle;
        for (let k = 0; k < SAMPLES; k++) {
          const u = U_START + (U_SPAN * k) / (SAMPLES - 1);
          centreY[k] =
            bundleCentre(shape, u, time, focus, config.amplitude) * height;
          halfWidth[k] =
            bundleHalfWidth(shape, u, time, config.spread) * height;
        }

        // One gradient along the arc per bundle: transparent ends, the
        // primary body, a highlight that slides slowly, then the specular
        // crossover right behind it.
        const fromX = shape.mirrored
          ? (xs[SAMPLES - 1] ?? width)
          : (xs[0] ?? 0);
        const toX = shape.mirrored ? (xs[0] ?? 0) : (xs[SAMPLES - 1] ?? width);
        const fromY = centreY[shape.mirrored ? SAMPLES - 1 : 0] ?? 0;
        const toY = centreY[shape.mirrored ? 0 : SAMPLES - 1] ?? 0;
        const gradient = ctx.createLinearGradient(fromX, fromY, toX, toY);
        const glint = 0.5 + 0.18 * Math.sin(time * 0.22 + shape.phase);
        gradient.addColorStop(0, rgba(palette.primary, 0));
        gradient.addColorStop(0.12, rgba(palette.primary, 0.9));
        gradient.addColorStop(glint - 0.1, rgba(palette.primary, 1));
        gradient.addColorStop(glint, rgba(palette.highlight, 1));
        gradient.addColorStop(glint + 0.1, rgba(palette.specular, 1));
        gradient.addColorStop(0.88, rgba(palette.primary, 0.9));
        gradient.addColorStop(1, rgba(palette.primary, 0));
        ctx.strokeStyle = gradient;

        for (let s = 0; s < strands; s++) {
          const lane = strands > 1 ? (s / (strands - 1)) * 2 - 1 : 0;
          for (let k = 0; k < SAMPLES; k++) {
            ys[k] = (centreY[k] ?? 0) + lane * (halfWidth[k] ?? 0);
          }
          // A silk sheen travels across the strands of the bundle.
          const sheen =
            0.5 + 0.5 * Math.sin(lane * 4.2 + shape.phase + time * 0.4);
          ctx.globalAlpha = minAlpha + (maxAlpha - minAlpha) * sheen;
          ctx.lineWidth =
            minWidth + (maxWidth - minWidth) * ribbonHash(b + 1, s + 1);
          strokeSamples();
        }
      }

      // Light dust riding the bundles, a mote every few strands at most.
      for (let i = 0; i < dust; i++) {
        const bundle = bundles[i % Math.max(bundles.length, 1)];
        if (!bundle) continue;
        const speed = 0.02 + 0.05 * ribbonHash(i + 1, 7);
        const travelled = ribbonHash(i + 1, 3) + time * speed;
        const u = U_START + (travelled - Math.floor(travelled)) * U_SPAN;
        const lane = (ribbonHash(i + 1, 11) * 2 - 1) * 1.5;
        const x = u * width;
        const y =
          (bundleCentre(bundle.shape, u, time, focus, config.amplitude) +
            lane * bundleHalfWidth(bundle.shape, u, time, config.spread)) *
          height;
        const twinkle = 0.5 + 0.5 * Math.sin(time * 1.3 + i * GOLDEN_ANGLE);
        // Fade in and out at the ends of the run, like the strands do.
        const edge = Math.min(1, (0.5 - Math.abs(u - 0.5)) * 8);
        ctx.globalAlpha =
          Math.max(0, edge) * (minAlpha + (maxAlpha - minAlpha) * twinkle);
        ctx.fillStyle = rgba(
          i % 3 === 0 ? palette.specular : palette.highlight,
          1,
        );
        ctx.beginPath();
        ctx.arc(x, y, 0.6 + 0.8 * ribbonHash(i + 1, 5), 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min(now - lastFrame, MAX_FRAME_MS);
      lastFrame = now;
      const ease = dampFactor(config.damping, dt);
      progress += (targetProgress - progress) * ease;
      nudge += (targetNudge - nudge) * ease;
      // The push from a scroll fades back to the calm ambient flow.
      targetNudge -= targetNudge * ease;
      time += ((config.speed + nudge) * dt) / 1000;
      draw();
    };

    const stop = () => {
      cancelAnimationFrame(rafId);
      rafId = 0;
    };

    const play = () => {
      stop();
      const mode = ribbonRunMode({
        kind: config.kind,
        hidden: document.hidden,
        reducedMotion: reducedQuery.matches,
      });
      if (mode === "stopped") return;
      if (mode === "static") {
        // One still frame for where the page is now, and no loop.
        progress = targetProgress;
        draw();
        return;
      }
      // Paint now, so the canvas is never empty while it fades in or after
      // a resize cleared it; the loop takes over on the next frame.
      draw();
      lastFrame = performance.now();
      rafId = requestAnimationFrame(frame);
    };

    const rebuild = () => {
      resize();
      play();
    };

    // Passive, and it only stores numbers: the frame eases toward them.
    const onScroll = () => {
      const y = window.scrollY;
      const now = performance.now();
      const elapsed = now - lastScrollAt;
      if (elapsed > 0 && elapsed < 250) {
        targetNudge = scrollNudge(
          (y - lastScrollY) / elapsed,
          config.scrollNudge,
        );
      }
      lastScrollY = y;
      lastScrollAt = now;
      targetProgress = scrollProgress(y, maxScroll);
    };

    const onVisibilityChange = () => {
      if (document.hidden) stop();
      else if (rafId === 0 && !reducedQuery.matches) play();
    };

    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        // A mobile URL bar collapsing only shortens the viewport: keep the
        // frame instead of rebuilding on every scroll direction change.
        if (window.innerWidth === width && window.innerHeight <= height) {
          measurePage();
          return;
        }
        rebuild();
      }, 150);
    };

    const onDprChange = () => {
      watchDpr();
      rebuild();
    };
    const watchDpr = () => {
      dprQuery?.removeEventListener("change", onDprChange);
      dprQuery = window.matchMedia(
        `(resolution: ${window.devicePixelRatio || 1}dppx)`,
      );
      dprQuery.addEventListener("change", onDprChange);
    };

    const start = () => {
      startHandle = 0;
      resize();
      progress = targetProgress;
      lastScrollY = window.scrollY;
      play();
      canvas.dataset.ready = "true";
      document.addEventListener("visibilitychange", onVisibilityChange);
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onResize);
      reducedQuery.addEventListener("change", rebuild);
      watchDpr();
      if (typeof ResizeObserver === "function") {
        pageObserver = new ResizeObserver(measurePage);
        pageObserver.observe(document.body);
      }
    };

    const idle = typeof window.requestIdleCallback === "function";
    startHandle = idle
      ? window.requestIdleCallback(start, { timeout: 1200 })
      : window.setTimeout(start, 200);

    return () => {
      if (startHandle !== 0) {
        if (idle) window.cancelIdleCallback(startHandle);
        else window.clearTimeout(startHandle);
      }
      stop();
      clearTimeout(resizeTimer);
      pageObserver?.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      reducedQuery.removeEventListener("change", rebuild);
      dprQuery?.removeEventListener("change", onDprChange);
    };
  }, [resolvedTheme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="matrix-ribbons-canvas absolute top-0 left-0"
    />
  );
}
