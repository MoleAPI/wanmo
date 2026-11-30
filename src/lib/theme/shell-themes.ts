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
  /** Strand body colour. */
  primary: string;
  /** Luminous highlight in the middle of the arc. */
  highlight: string;
  /** Warm specular crossover right after the highlight. */
  specular: string;
  /** Where the bundles meet, as viewport fractions [x, y]. */
  focus: readonly [x: number, y: number];
};

export type RibbonsBackdrop = {
  /** Vector silk ribbons drawn live on a transparent canvas
   *  (light-ribbons-canvas.tsx). Every knob of the look is here. */
  kind: "ribbons";
  /** Canvas opacity once drawn, `--mx-ribbons-opacity`. */
  opacity: number;
  /** Intersecting ribbon bundles; compact is < 768px or a low-power device. */
  bundles: { desktop: number; compact: number };
  /** Strands per bundle, [fewest, most], spread across the bundles. */
  strands: {
    desktop: readonly [min: number, max: number];
    compact: readonly [min: number, max: number];
  };
  /** Strand stroke width in CSS px, [thinnest, thickest]. */
  strandWidth: readonly [min: number, max: number];
  /** Strand alpha, [faintest, brightest], before `opacity`. The ceiling
   *  keeps ink over a single strand at 7:1 or better (test-enforced). */
  strandAlpha: readonly [min: number, max: number];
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
  // Modular Wan blue on ice white, with live vector silk ribbons whose hue
  // and focus follow the scroll (v2.6 item 3). No rain in light, and never a
  // dark pixel: the canvas is transparent over `background`.
  light: {
    radius: "0px",
    background: "#f7faff",
    foreground: "#031846",
    accent: "#005efa",
    accentForeground: "#ffffff",
    backdrop: {
      kind: "ribbons",
      opacity: 0.76,
      bundles: { desktop: 4, compact: 3 },
      strands: { desktop: [18, 26], compact: [10, 14] },
      strandWidth: [0.75, 1.65],
      strandAlpha: [0.18, 0.62],
      speed: 0.16,
      amplitude: 0.075,
      spread: 0.085,
      dust: 28,
      damping: 0.06,
      scrollNudge: 0.9,
      // The focus travels upper right, mid left, lower right.
      checkpoints: [
        // Hero.
        {
          at: 0,
          primary: "#005efa",
          highlight: "#38bdf8",
          specular: "#d9a441",
          focus: [0.78, 0.26],
        },
        // Model gallery.
        {
          at: 0.33,
          primary: "#2563eb",
          highlight: "#6366f1",
          specular: "#93c5fd",
          focus: [0.4, 0.44],
        },
        // Clients and workspace.
        {
          at: 0.66,
          primary: "#0284c7",
          highlight: "#0d9488",
          specular: "#cbd5e1",
          focus: [0.3, 0.58],
        },
        // Quickstart, FAQ, CTA.
        {
          at: 1,
          primary: "#1d4ed8",
          highlight: "#005efa",
          specular: "#c8964b",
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
