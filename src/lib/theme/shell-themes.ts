import { t, type Static } from "elysia";

/**
 * Public-shell theme registry (spec v2.5 item 3). The `.wanmo-shell` /
 * `.wanmo-matrix-home` look per light/dark mode: corner radius, page and ink
 * colours, the brand accent, and which backdrop the home paints with its
 * knobs. A new look, a corner change or a backdrop swap is an edit HERE;
 * no component and no hand-written CSS changes.
 *
 * Emitted as CSS variables by `buildShellCss` below into the root layout's
 * `<style id="shell-theme">` (build-css.ts stays the user-theme emitter; it
 * pulls next/font, which this registry and its tests must not). globals.css only READS them (the
 * derived `--wm-*` / `--mx-*` tints and every backdrop rule). Each backdrop
 * canvas reads `shellBackdrop()` to decide whether to start at all, and the
 * ribbons canvas takes its whole configuration from it.
 *
 * One light/dark pair, toggled by the `.dark` class. There is deliberately no
 * runtime palette picker; that switcher was removed in v2.3.
 */
export const shellMode = t.Union([t.Literal("light"), t.Literal("dark")]);
export type ShellMode = Static<typeof shellMode>;

export const shellBackdropKind = t.Union([
  t.Literal("ribbons"),
  t.Literal("rain"),
  t.Literal("none"),
]);
export type ShellBackdropKind = Static<typeof shellBackdropKind>;

/** One stop of the ribbons' scroll journey (home, top to bottom). */
export type RibbonCheckpoint = {
  /** Normalized scroll progress of this stop, 0 (top) to 1 (page end). */
  at: number;
  /** First silk hue: the brand-blue family, the body of most bundles. */
  primary: string;
  /** Second silk hue, the metallic counterpoint (gold, rose-gold, mint). */
  highlight: string;
  /** Third silk hue, the pale glint (lilac, ice silver, pale gold, sky). */
  specular: string;
  /** Where the bundles meet, as viewport fractions [x, y]. */
  focus: readonly [x: number, y: number];
};

export type RibbonsBackdrop = {
  /** Vector silk ribbons drawn live on a transparent canvas
   *  (light-ribbons-canvas.tsx). Every knob of the look is here. */
  kind: "ribbons";
  /** Canvas opacity once drawn, `--mx-ribbons-opacity`. This is the contrast
   *  budget of the whole field: layers stack, the canvas opacity caps them. */
  opacity: number;
  /** Intersecting ribbon bundles; compact is < 768px or a low-power device. */
  bundles: { desktop: number; compact: number };
  /**
   * Layer 1, the silk body: translucent bands filled under each bundle so it
   * reads as sheer cloth, not loose wires. `scales` are the band half-widths
   * in bundle half-widths, widest first (the stack is the soft edge), and
   * `alpha` is one band's alpha before `opacity`.
   */
  halo: { scales: readonly number[]; alpha: number };
  /** Layer 2, fibres per bundle, [fewest, most], spread across the bundles. */
  strands: {
    desktop: readonly [min: number, max: number];
    compact: readonly [min: number, max: number];
  };
  /** Fibre stroke width in CSS px, [thinnest, thickest]. */
  strandWidth: readonly [min: number, max: number];
  /** Fibre alpha, [faintest, brightest], before `opacity`. */
  strandAlpha: readonly [min: number, max: number];
  /** How far a fibre wanders off its lane, as a fraction of the viewport
   *  height: each fibre's own small wave, so neighbours never run parallel. */
  microPhase: number;
  /**
   * Layer 3, the specular ridge: near-white strokes along `lanes` (-1 to 1
   * across the bundle), added with the `lighter` operation so they can only
   * brighten. `span` is the half-length of the lit window along the arc.
   */
  crest: {
    color: string;
    lanes: readonly number[];
    width: number;
    alpha: number;
    span: number;
  };
  /** Ambient flow, radians of wave phase per second. */
  speed: number;
  /** Wave height as a fraction of the viewport height. */
  amplitude: number;
  /** Bundle thickness at its widest, as a fraction of the viewport height. */
  spread: number;
  /** Light dust motes drifting along the bundles (halved when compact). */
  dust: number;
  /** Per-frame easing (at 60 fps) toward the scroll target. */
  damping: number;
  /** Most extra phase speed a fast scroll may add, radians per second. */
  scrollNudge: number;
  /** Colour and focus stops, ascending by `at`, first 0 and last 1. */
  checkpoints: readonly RibbonCheckpoint[];
};

export type ShellBackdrop =
  | RibbonsBackdrop
  | {
      /** Matrix rain canvas (matrix-rain-canvas.tsx). */
      kind: "rain";
      /** Canvas opacity once drawn, `--mx-rain`. */
      opacity: number;
    }
  | { kind: "none" };

export type ShellTheme = {
  /** `--radius`: every card, control and badge corner in the shell. */
  radius: string;
  background: string;
  foreground: string;
  /** Brand accent, emitted as `--primary` and `--mx-accent`. */
  accent: string;
  /** Text on the accent, `--primary-foreground`. */
  accentForeground: string;
  backdrop: ShellBackdrop;
};

export const SHELL_THEMES: Record<ShellMode, ShellTheme> = {
  // Modular Wan blue on ice white, with live vector silk ribbons whose hues
  // and focus follow the scroll (v2.6 item 3). Wave-4 1.1 draws each bundle
  // in three layers: a sheer body, the fibres, a specular ridge. No rain in
  // light, and never a dark pixel: the canvas is transparent over
  // `background`.
  light: {
    radius: "0px",
    background: "#f7faff",
    foreground: "#031846",
    accent: "#005efa",
    accentForeground: "#ffffff",
    backdrop: {
      kind: "ribbons",
      // Low on purpose: at this opacity even a fully opaque stack of the
      // darkest hue keeps ink at 7:1, so no pixel of any frame can go dark
      // (test-enforced). The layer alphas below are sized against it.
      opacity: 0.48,
      bundles: { desktop: 4, compact: 3 },
      halo: { scales: [1.8, 1.5, 1.2, 0.9, 0.55], alpha: 0.085 },
      strands: { desktop: [14, 18], compact: [9, 12] },
      strandWidth: [0.65, 1.5],
      strandAlpha: [0.24, 0.76],
      microPhase: 0.0022,
      crest: {
        color: "#fff8ea",
        lanes: [-0.42, 0.18, 0.66],
        width: 1.15,
        alpha: 0.9,
        span: 0.2,
      },
      speed: 0.16,
      amplitude: 0.075,
      spread: 0.085,
      dust: 28,
      damping: 0.06,
      scrollNudge: 0.9,
      // The focus travels upper right, mid left, lower right.
      checkpoints: [
        // Hero: electric blue, champagne gold, pale lilac.
        {
          at: 0,
          primary: "#005efa",
          highlight: "#d9a441",
          specular: "#a78bfa",
          focus: [0.78, 0.26],
        },
        // Model gallery: cobalt, coral rose-gold, ice silver.
        {
          at: 0.33,
          primary: "#2563eb",
          highlight: "#e07a9a",
          specular: "#93c5fd",
          focus: [0.4, 0.44],
        },
        // Clients and workspace: gulf cyan, emerald mint, pale gold.
        {
          at: 0.66,
          primary: "#0284c7",
          highlight: "#0d9488",
          specular: "#e2c07d",
          focus: [0.3, 0.58],
        },
        // Quickstart, FAQ, CTA: royal indigo, rose champagne, luminous sky.
        {
          at: 1,
          primary: "#1d4ed8",
          highlight: "#c8964b",
          specular: "#38bdf8",
          focus: [0.74, 0.76],
        },
      ],
    },
  },
  // Matrix phosphor green on obsidian. The rain reads at first glance
  // (v2.4 §11: the 0.30-0.36 band).
  dark: {
    radius: "0px",
    background: "#030806",
    foreground: "#f0f4f2",
    accent: "#00ff88",
    accentForeground: "#02140a",
    backdrop: { kind: "rain", opacity: 0.34 },
  },
};

/** The backdrop for a next-themes `resolvedTheme` (undefined before mount). */
export function shellBackdrop(
  resolvedTheme: string | undefined,
): ShellBackdrop {
  return SHELL_THEMES[resolvedTheme === "dark" ? "dark" : "light"].backdrop;
}

/** Whether any mode paints the given backdrop, so home renders its layer. */
export function shellUsesBackdrop(kind: ShellBackdropKind): boolean {
  return Object.values(SHELL_THEMES).some(
    (mode) => mode.backdrop.kind === kind,
  );
}

/**
 * The CSS variables one mode sets, names without the leading `--` (the
 * emitter adds it, like every other theme token). Backdrop layers are switched with
 * `--mx-ribbons-display` / `--mx-rain-display` (read by globals.css), so a
 * hidden layer is `display: none` and its canvas never starts a loop.
 */
export function shellThemeVars(theme: ShellTheme): Record<string, string> {
  const { backdrop } = theme;
  return {
    radius: theme.radius,
    background: theme.background,
    foreground: theme.foreground,
    primary: theme.accent,
    "primary-foreground": theme.accentForeground,
    "mx-accent": theme.accent,
    "mx-ribbons-display": backdrop.kind === "ribbons" ? "block" : "none",
    "mx-rain-display": backdrop.kind === "rain" ? "block" : "none",
    "mx-rain": backdrop.kind === "rain" ? String(backdrop.opacity) : "0",
    ...(backdrop.kind === "ribbons" && {
      "mx-ribbons-opacity": String(backdrop.opacity),
    }),
  };
}

/** Selector of the public shell (navbar pages and the home page). */
export const SHELL_SELECTOR = ".wanmo-shell,.wanmo-matrix-home";

// Registry values are code, not user input, but they still land in a raw
// <style>, so the emitter refuses anything that could close the block.
const SAFE_NAME_RE = /^[a-z0-9-]+$/;
const UNSAFE_VALUE_RE = /[<>{};\\@]|url\(|expression\(/i;

function emitShellBlock(selector: string, vars: Record<string, string>) {
  const body = Object.entries(vars)
    .map(([name, value]) => {
      if (!SAFE_NAME_RE.test(name) || UNSAFE_VALUE_RE.test(value))
        throw new Error(`Unsafe shell theme variable: ${name}`);
      return `--${name}: ${value};`;
    })
    .join("");
  return `${selector}{${body}}`;
}

/**
 * The registry as CSS: light on the shell roots, dark under `.dark`, the
 * same specificity as the hand-written tint blocks in globals.css (which own
 * disjoint variables). Static per build, so server HTML and client hydration
 * always agree.
 */
export function buildShellCss(): string {
  const dark = SHELL_SELECTOR.split(",")
    .map((selector) => `.dark ${selector}`)
    .join(",");
  return (
    emitShellBlock(SHELL_SELECTOR, shellThemeVars(SHELL_THEMES.light)) +
    emitShellBlock(dark, shellThemeVars(SHELL_THEMES.dark))
  );
}
