"use client";

import {
  shellBackdrop,
  type RibbonCheckpoint,
  type RibbonsBackdrop,
  type ShellBackdropKind,
} from "@/lib/theme/shell-themes";
import { useEffect, useRef } from "react";

/**
 * Light-mode home backdrop (spec v2.6 item 3): silk metallic ribbon bundles
 * drawn live as vector strokes on a TRANSPARENT canvas over the ice-white
 * page, so they stay sharp at any resolution (the raster they replace was
 * 1376x768 stretched over 4K). Nothing here ever fills the canvas: no dark
 * pixel can appear behind the content.
 *
 * Wave-4 1.1 draws each bundle as three optical layers, bottom to top:
 *   1. the silk body, nested translucent bands in the bundle's three hues;
 *   2. the fibres, 14-18 hair strokes that each wander a little off their
 *      lane and breathe in alpha and width across the bundle;
 *   3. the specular ridge, near-white strokes added with `lighter`.
 * Only layer 3 uses `lighter`, and only in a near-white colour: on a
 * transparent canvas that operation adds alpha, so a coloured `lighter`
 * stroke would DARKEN the white page behind it.
 *
 * Every knob of the look (checkpoint colours, bundle and strand counts,
 * widths, body, ridge, speed, amplitude, dust) is
 * `SHELL_THEMES.light.backdrop` in shell-themes.ts. This file owns geometry,
 * the frame loop and its PageSpeed guardrails (the constants right below).
 */

/** Device pixels per CSS pixel, capped: a phone stops at 1.5 (a 3x panel
 *  would paint four times the pixels for hair lines nobody resolves), a
 *  desktop at 1.5. */
export const RIBBON_DPR_CAP_MOBILE = 1.5;
export const RIBBON_DPR_CAP_DESKTOP = 1.5;
/** The calm drift paints at 30 fps: at least this long between two paints. */
export const RIBBON_IDLE_FRAME_MS = 33.3;
/**
 * rAF timestamps are vsync ticks read off a clock the browser coarsens to
 * 0.1 ms, so two 60 Hz frames measure 33.2 to 33.4 ms. Without this slack
 * every other "33.3 ms" check would miss by a hair and the drift would run
 * at 20 fps. It is far below one frame at any refresh rate, so the paints
 * themselves stay a whole number of display frames apart (33.3 ms at 60,
 * 90 and 120 Hz).
 */
export const RIBBON_FRAME_SLACK_MS = 1;
/** The first frame waits for an idle period (LCP and hydration go first):
 *  at most this long, or this timer where `requestIdleCallback` is absent. */
export const RIBBON_START_IDLE_TIMEOUT_MS = 300;
export const RIBBON_START_FALLBACK_MS = 120;
/** The fibre bands of the silk model (spec Wave-4 1.1). */
export const SILK_FIBER_BAND = {
  desktop: [14, 18],
  compact: [9, 12],
} as const;
export const SILK_FIBER_WIDTH_BAND = [0.65, 1.5] as const;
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
/** How far the mix of two neighbouring hues is lifted toward the ridge
 *  colour where one hands over to the other along the arc. */
const SILK_BRIDGE_LIFT = 0.55;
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

/** The backing-store scale: the device's ratio up to the cap for its
 *  viewport (phones under the compact breakpoint 1.5, everything else 2). */
export function effectiveRibbonDpr(
  devicePixelRatio: number | undefined,
  viewportWidth: number,
): number {
  const ratio =
    typeof devicePixelRatio === "number" && devicePixelRatio > 0
      ? devicePixelRatio
      : 1;
  const cap =
    viewportWidth < RIBBON_COMPACT_BREAKPOINT
      ? RIBBON_DPR_CAP_MOBILE
      : RIBBON_DPR_CAP_DESKTOP;
  return Math.min(ratio, cap);
}

/** Scrolling and resting share the same calm paint cadence. */
export function ribbonFrameInterval(): number {
  return RIBBON_IDLE_FRAME_MS;
}

/** The frame gate: rAF fires at the display rate, a paint happens only when
 *  the interval for the current state has passed since the last one. */
export function shouldPaintRibbonFrame(
  now: number,
  lastPaint: number,
): boolean {
  return now - lastPaint + RIBBON_FRAME_SLACK_MS >= ribbonFrameInterval();
}

type IdleHost = {
  requestIdleCallback?: (
    callback: () => void,
    options?: { timeout: number },
  ) => number;
  cancelIdleCallback?: (handle: number) => void;
  setTimeout: (callback: () => void, ms: number) => number;
  clearTimeout: (handle: number) => void;
};

/**
 * Run `start` once the main thread is idle, so setting up the canvas and
 * drawing its first frame never competes with LCP or hydration. Returns the
 * cancel for a component that unmounts first.
 */
export function scheduleRibbonStart(
  host: IdleHost,
  start: () => void,
): () => void {
  if (
    typeof host.requestIdleCallback === "function" &&
    typeof host.cancelIdleCallback === "function"
  ) {
    const handle = host.requestIdleCallback(start, {
      timeout: RIBBON_START_IDLE_TIMEOUT_MS,
    });
    return () => host.cancelIdleCallback?.(handle);
  }
  const handle = host.setTimeout(start, RIBBON_START_FALLBACK_MS);
  return () => host.clearTimeout(handle);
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
 * mount and on resize and never animated. A background tab and a canvas
 * scrolled out of view stop, and resume when they are seen again.
 */
export function ribbonRunMode(state: {
  kind: ShellBackdropKind;
  hidden: boolean;
  offscreen: boolean;
  reducedMotion: boolean;
}): RibbonRunMode {
  if (state.kind !== "ribbons") return "stopped";
  if (state.reducedMotion) return "static";
  return state.hidden || state.offscreen ? "stopped" : "animate";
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

/**
 * The three hues of bundle `index`: every bundle carries all three, each
 * starting one further along, so the field shows blue, metal and glint
 * bodies side by side instead of four ribbons of one colour.
 */
export function bundleHues(
  palette: RibbonPalette,
  index: number,
): readonly [body: Rgb, mid: Rgb, tip: Rgb] {
  const hues = [palette.primary, palette.highlight, palette.specular] as const;
  const at = (offset: number) =>
    hues[(((index + offset) % 3) + 3) % 3] ?? palette.primary;
  return [at(0), at(1), at(2)];
}

/**
 * How one fibre sits in its bundle, both in [0, 1]. `lane` is its place on
 * the normal axis (-1 one edge, 1 the other). Alpha falls toward the edges
 * (cloth thins out there) under a sheen that travels across the bundle;
 * width breathes on its own slower wave, so thick and thin fibres trade
 * places like the filaments of woven satin.
 */
export function fiberProfile(
  lane: number,
  phase: number,
  time: number,
): { alpha: number; width: number } {
  const edge = 0.55 + 0.45 * Math.cos((Math.PI / 2) * clamp01(Math.abs(lane)));
  const sheen = 0.5 + 0.5 * Math.sin(lane * 4.2 + phase + time * 0.4);
  return {
    alpha: clamp01(edge * (0.3 + 0.7 * sheen)),
    width: clamp01(
      0.5 + 0.5 * Math.sin(lane * 3.1 - phase * 0.7 + time * 0.27),
    ),
  };
}

/** A fibre's own small wave off its lane, in [-1, 1]: `seed` (0 to 1) gives
 *  each fibre its phase, so neighbours never run exactly parallel. */
export function fiberWander(u: number, seed: number, time: number): number {
  return Math.sin(TAU * (1.7 + seed) * u + seed * TAU + time * 0.7);
}

/** Alpha of the silk body at its centre, where every band overlaps. */
export function haloCover(halo: RibbonsBackdrop["halo"]): number {
  return 1 - Math.pow(1 - clamp01(halo.alpha), halo.scales.length);
}

const HEX = /^#[0-9a-f]{6}$/;
const within = (value: number, min: number, max: number) =>
  Number.isFinite(value) && value >= min && value <= max;

/**
 * What is wrong with a ribbons registry entry, empty when it is a valid
 * three-layer silk model. The registry is hand-edited, and a value outside
 * these bands is how a dark block or a 40-fibre bundle would ship.
 */
export function validateSilkConfig(config: RibbonsBackdrop): string[] {
  const problems: string[] = [];
  const need = (ok: boolean, problem: string) => {
    if (!ok) problems.push(problem);
  };
  const { checkpoints, halo, strands, crest } = config;

  need(checkpoints.length === 4, "checkpoints: exactly four stops");
  need(
    checkpoints[0]?.at === 0 && checkpoints.at(-1)?.at === 1,
    "checkpoints: first at 0, last at 1",
  );
  need(
    checkpoints.every(
      (c, i) => i === 0 || c.at > (checkpoints[i - 1]?.at ?? 1),
    ),
    "checkpoints: ascending",
  );
  need(
    checkpoints.every((c) =>
      [c.primary, c.highlight, c.specular].every((hue) => HEX.test(hue)),
    ),
    "checkpoints: three #rrggbb hues each",
  );

  need(halo.scales.length >= 2, "halo: at least two bands for a soft edge");
  need(
    halo.scales.every(
      (scale, i) => scale > 0 && (i === 0 || scale < (halo.scales[i - 1] ?? 0)),
    ),
    "halo: band scales positive, widest first",
  );
  need(
    halo.alpha > 0 && haloCover(halo) <= 0.4,
    "halo: translucent (stacked alpha at most 0.4)",
  );

  for (const field of ["desktop", "compact"] as const) {
    const [min, max] = strands[field];
    const [low, high] = SILK_FIBER_BAND[field];
    need(
      Number.isInteger(min) && Number.isInteger(max) && min <= max,
      `strands.${field}: an integer range`,
    );
    need(
      within(min, low, high) && within(max, low, high),
      `strands.${field}: inside ${low}-${high}`,
    );
  }
  need(
    strands.compact[1] < strands.desktop[0],
    "strands: compact lighter than desktop",
  );
  need(
    config.strandWidth[0] <= config.strandWidth[1] &&
      config.strandWidth.every((w) =>
        within(w, SILK_FIBER_WIDTH_BAND[0], SILK_FIBER_WIDTH_BAND[1]),
      ),
    "strandWidth: inside 0.65-1.5px",
  );
  need(
    config.strandAlpha[0] > 0 &&
      config.strandAlpha[0] < config.strandAlpha[1] &&
      config.strandAlpha[1] <= 1,
    "strandAlpha: 0 < faintest < brightest <= 1",
  );
  need(within(config.microPhase, 0, 0.01), "microPhase: 0 to 0.01");

  need(HEX.test(crest.color), "crest.color: #rrggbb");
  need(
    crest.lanes.length > 0 && crest.lanes.every((lane) => within(lane, -1, 1)),
    "crest.lanes: inside the bundle (-1 to 1)",
  );
  need(within(crest.width, 0.5, 2), "crest.width: 0.5-2px");
  need(crest.alpha > 0 && crest.alpha <= 1, "crest.alpha: 0 to 1");
  need(crest.span > 0 && crest.span <= 0.3, "crest.span: 0 to 0.3");

  need(config.opacity > 0 && config.opacity <= 1, "opacity: 0 to 1");
  need(config.damping > 0 && config.damping < 1, "damping: 0 to 1");
  return problems;
}

function rgba(color: Rgb, alpha: number): string {
  return `rgba(${color[0]},${color[1]},${color[2]},${alpha})`;
}

export function LightRibbonsCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const currentTheme = () =>
      root.classList.contains("dark") ? "dark" : "light";
    let theme = currentTheme();
    let initial = true;
    const setup = () => {
      // A mode whose registry backdrop is not ribbons (dark: the rain) never
      // paints them (the canvas is display:none there, shell-themes.ts), so no
      // context, loop or listeners until the theme is light again. The cleanup
      // of the previous run has already cancelled the frame.
      const backdrop = shellBackdrop(theme);
      if (backdrop.kind !== "ribbons") return;
      const config: RibbonsBackdrop = backdrop;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const reducedQuery = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      );
      const lowPower = isLowPowerDevice(navigator);

      let width = 0;
      let height = 0;
      let maxScroll = 0;
      let bundles: { shape: BundleShape; strands: number }[] = [];
      let dust = 0;
      let rafId = 0;
      let lastPaint = 0;
      let offscreen = false;
      let time = 0;
      let progress = 0;
      let targetProgress = 0;
      let nudge = 0;
      let targetNudge = 0;
      let lastScrollY = 0;
      // No scroll yet: the loop opens in the calm 30 fps state.
      let lastScrollAt = Number.NEGATIVE_INFINITY;
      let started = false;
      let resizeTimer: ReturnType<typeof setTimeout> | undefined;
      let dprQuery: MediaQueryList | undefined;
      let pageObserver: ResizeObserver | undefined;
      let viewObserver: IntersectionObserver | undefined;
      let compact = false;
      const crestColour = hexToRgb(config.crest.color);

      const silkBridge = (from: Rgb, to: Rgb) =>
        mixRgb(mixRgb(from, to, 0.5), crestColour, SILK_BRIDGE_LIFT);

      // Reused every frame: the loop allocates nothing but gradient objects.
      const centreY = new Float32Array(SAMPLES);
      const halfWidth = new Float32Array(SAMPLES);
      const us = new Float32Array(SAMPLES);
      const xs = new Float32Array(SAMPLES);
      const ys = new Float32Array(SAMPLES);
      const backYs = new Float32Array(SAMPLES);

      // Layout is read here only (resize, and when the page grows or shrinks),
      // never in the scroll handler or the frame.
      const measurePage = () => {
        maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        targetProgress = scrollProgress(window.scrollY, maxScroll);
      };

      const resize = () => {
        width = window.innerWidth;
        height = window.innerHeight;
        const dpr = effectiveRibbonDpr(window.devicePixelRatio, width);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        compact = isCompactField(width, lowPower);
        const count = compact ? config.bundles.compact : config.bundles.desktop;
        const range = compact ? config.strands.compact : config.strands.desktop;
        bundles = Array.from({ length: count }, (_, index) => ({
          shape: bundleShape(index, count),
          strands: strandBudget(range, index, count),
        }));
        dust = compact ? Math.round(config.dust / 2) : config.dust;
        for (let k = 0; k < SAMPLES; k++) {
          us[k] = U_START + (U_SPAN * k) / (SAMPLES - 1);
          xs[k] = (us[k] ?? 0) * width;
        }
        measurePage();
      };

      /** Add a sampled curve to the path as a Catmull-Rom spline in cubic
       *  Beziers, left to right (`step` 1) or back again (`step` -1). */
      const traceSamples = (line: Float32Array, step: 1 | -1) => {
        const last = SAMPLES - 1;
        const clampIndex = (k: number) => Math.min(Math.max(k, 0), last);
        for (let i = 0; i < last; i++) {
          const k = step === 1 ? i : last - i;
          const next = k + step;
          const before = clampIndex(k - step);
          const after = clampIndex(next + step);
          const x1 = xs[k] ?? 0;
          const y1 = line[k] ?? 0;
          const x2 = xs[next] ?? 0;
          const y2 = line[next] ?? 0;
          ctx.bezierCurveTo(
            x1 + (x2 - (xs[before] ?? 0)) / 6,
            y1 + (y2 - (line[before] ?? 0)) / 6,
            x2 - ((xs[after] ?? 0) - x1) / 6,
            y2 - ((line[after] ?? 0) - y1) / 6,
            x2,
            y2,
          );
        }
      };

      const strokeSamples = () => {
        ctx.beginPath();
        ctx.moveTo(xs[0] ?? 0, ys[0] ?? 0);
        traceSamples(ys, 1);
        ctx.stroke();
      };

      /** Fill the band between the two edges `scale` half-widths either side
       *  of the centre line. It closes on itself where the ribbon twists. */
      const fillBand = (scale: number) => {
        const last = SAMPLES - 1;
        for (let k = 0; k < SAMPLES; k++) {
          const reach = scale * (halfWidth[k] ?? 0);
          ys[k] = (centreY[k] ?? 0) + reach;
          backYs[k] = (centreY[k] ?? 0) - reach;
        }
        ctx.beginPath();
        ctx.moveTo(xs[0] ?? 0, ys[0] ?? 0);
        traceSamples(ys, 1);
        ctx.lineTo(xs[last] ?? 0, backYs[last] ?? 0);
        traceSamples(backYs, -1);
        ctx.closePath();
        ctx.fill();
      };

      const gradientCache = new Map<
        string,
        { key: string; value: CanvasGradient }
      >();
      const draw = () => {
        ctx.clearRect(0, 0, width, height);
        const palette = ribbonPalette(progress, config.checkpoints);
        const focus = ribbonFocus(progress, config.checkpoints);
        const [minWidth, maxWidth] = config.strandWidth;
        const [minAlpha, maxAlpha] = config.strandAlpha;
        const wander = config.microPhase * height;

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

          // One gradient along the arc per bundle, shared by the body and the
          // fibres: transparent ends, the body hue, then the two other hues
          // of the checkpoint in a band that slides slowly along the ribbon.
          const [body, mid, tip] = bundleHues(palette, b);
          const fromX = shape.mirrored
            ? (xs[SAMPLES - 1] ?? width)
            : (xs[0] ?? 0);
          const toX = shape.mirrored
            ? (xs[0] ?? 0)
            : (xs[SAMPLES - 1] ?? width);
          const fromY = centreY[shape.mirrored ? SAMPLES - 1 : 0] ?? 0;
          const toY = centreY[shape.mirrored ? 0 : SAMPLES - 1] ?? 0;
          const glint = 0.5 + 0.16 * Math.sin(time * 0.22 + shape.phase);
          // Reuse colour fields until their endpoints move a quarter pixel or
          // their highlight moves by 1/4096 of the arc. Geometry stays exact.
          const gradientKey = JSON.stringify([
            width,
            height,
            body,
            mid,
            tip,
            Math.round(fromY * 4),
            Math.round(toY * 4),
            Math.round(glint * 4096),
          ]);
          const gradientFor = (layer: string, create: () => CanvasGradient) => {
            const cached = gradientCache.get(layer);
            if (cached?.key === gradientKey) return cached.value;
            const value = create();
            gradientCache.set(layer, { key: gradientKey, value });
            return value;
          };
          const gradient = gradientFor(`body:${b}`, () => {
            const gradient = ctx.createLinearGradient(fromX, fromY, toX, toY);
            // Two hues far apart on the wheel (blue to gold) meet in a dull
            // grey when mixed straight, so each hand-over passes through a pale
            // sheen instead: the cloth catches the light where its colour turns.
            gradient.addColorStop(0, rgba(body, 0));
            gradient.addColorStop(0.1, rgba(body, 0.9));
            gradient.addColorStop(glint - 0.24, rgba(body, 1));
            gradient.addColorStop(glint - 0.17, rgba(silkBridge(body, mid), 1));
            gradient.addColorStop(glint - 0.1, rgba(mid, 1));
            gradient.addColorStop(glint, rgba(silkBridge(mid, tip), 1));
            gradient.addColorStop(glint + 0.1, rgba(tip, 1));
            gradient.addColorStop(glint + 0.17, rgba(silkBridge(tip, body), 1));
            gradient.addColorStop(glint + 0.24, rgba(body, 1));
            gradient.addColorStop(0.9, rgba(body, 0.9));
            gradient.addColorStop(1, rgba(body, 0));
            return gradient;
          });

          // Layer 1, the silk body: nested bands, the stack is the soft edge.
          ctx.fillStyle = gradient;
          ctx.globalAlpha = config.halo.alpha;
          for (const scale of config.halo.scales) fillBand(scale);

          // Layer 2, the fibres.
          ctx.strokeStyle = gradient;
          for (let s = 0; s < strands; s++) {
            const lane = strands > 1 ? (s / (strands - 1)) * 2 - 1 : 0;
            const seed = ribbonHash(b + 1, s + 1);
            for (let k = 0; k < SAMPLES; k++) {
              ys[k] =
                (centreY[k] ?? 0) +
                lane * (halfWidth[k] ?? 0) +
                wander * fiberWander(us[k] ?? 0, seed, time);
            }
            const profile = fiberProfile(lane, shape.phase, time);
            ctx.globalAlpha = minAlpha + (maxAlpha - minAlpha) * profile.alpha;
            ctx.lineWidth =
              minWidth +
              (maxWidth - minWidth) * (0.6 * profile.width + 0.4 * seed);
            strokeSamples();
          }

          // Layer 3, the specular ridge: a lit window around the glint, a soft
          // bloom under a crisp line. Near-white and additive, so it brightens
          // the silk under it and can never darken the page.
          const lit = gradientFor(`crest:${b}`, () => {
            const lit = ctx.createLinearGradient(fromX, fromY, toX, toY);
            lit.addColorStop(0, rgba(crestColour, 0));
            lit.addColorStop(glint - config.crest.span, rgba(crestColour, 0));
            lit.addColorStop(glint, rgba(crestColour, 1));
            lit.addColorStop(glint + config.crest.span, rgba(crestColour, 0));
            lit.addColorStop(1, rgba(crestColour, 0));
            return lit;
          });
          ctx.strokeStyle = lit;
          ctx.globalCompositeOperation = "lighter";
          for (const lane of config.crest.lanes) {
            for (let k = 0; k < SAMPLES; k++) {
              ys[k] = (centreY[k] ?? 0) + lane * (halfWidth[k] ?? 0);
            }
            if (!compact) {
              ctx.globalAlpha = config.crest.alpha * 0.28;
              ctx.lineWidth = config.crest.width * 4;
              strokeSamples();
            }
            ctx.globalAlpha = config.crest.alpha;
            ctx.lineWidth = config.crest.width;
            strokeSamples();
          }
          ctx.globalCompositeOperation = "source-over";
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
        // Keep the same cadence throughout scrolling.
        if (!shouldPaintRibbonFrame(now, lastPaint)) return;
        const dt = Math.min(now - lastPaint, MAX_FRAME_MS);
        lastPaint = now;
        const ease = dampFactor(config.damping * 0.9, dt);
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
          offscreen,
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
        lastPaint = performance.now();
        rafId = requestAnimationFrame(frame);
      };

      /** Back in view: restart the loop, unless it runs or motion is reduced
       *  (that mode already holds its one still frame). */
      const resume = () => {
        if (rafId === 0 && !reducedQuery.matches) play();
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
        else resume();
      };

      // The canvas scrolled or clipped out of view paints for nobody.
      const onIntersection: IntersectionObserverCallback = (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) return;
        offscreen = !entry.isIntersecting;
        if (offscreen) stop();
        else resume();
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
        started = true;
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
        if (typeof IntersectionObserver === "function") {
          viewObserver = new IntersectionObserver(onIntersection);
          viewObserver.observe(canvas);
        }
      };

      // Nothing above has touched the canvas yet: context aside, the set-up
      // and the first draw wait for an idle main thread.
      const cancelStart = initial
        ? scheduleRibbonStart(window, start)
        : (start(), () => {});

      return () => {
        if (!started) cancelStart();
        stop();
        clearTimeout(resizeTimer);
        pageObserver?.disconnect();
        viewObserver?.disconnect();
        document.removeEventListener("visibilitychange", onVisibilityChange);
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onResize);
        reducedQuery.removeEventListener("change", rebuild);
        dprQuery?.removeEventListener("change", onDprChange);
      };
    };
    let cleanup = setup();
    initial = false;
    const observer = new MutationObserver(() => {
      const nextTheme = currentTheme();
      if (nextTheme === theme) return;
      cleanup?.();
      theme = nextTheme;
      cleanup = setup();
    });
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => {
      observer.disconnect();
      cleanup?.();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="matrix-ribbons-canvas absolute top-0 left-0"
    />
  );
}
