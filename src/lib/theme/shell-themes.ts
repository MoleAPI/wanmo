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
 * derived `--wm-*` / `--mx-*` tints and every backdrop rule). The rain canvas
 * reads `shellBackdrop()` to decide whether to start at all.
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

export type ShellBackdrop =
  | {
      /** Metallic ribbons raster, two counter-drifting layers and a sheen. */
      kind: "ribbons";
      /** Peak opacity of the ribbon group over the page. */
      opacity: number;
      /** Drift cycle of the front and the mirrored back layer, seconds. */
      driftSeconds: readonly [front: number, back: number];
      /** One specular sweep across the field, seconds. */
      sheenSeconds: number;
    }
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

/** The ribbons raster, shared by every mode that uses the ribbons backdrop. */
export const RIBBONS_ASSET = {
  avif: "/images/home/light-metallic-ribbons.avif",
  webp: "/images/home/light-metallic-ribbons.webp",
  width: 1376,
  height: 768,
};

export const SHELL_THEMES: Record<ShellMode, ShellTheme> = {
  // Modular Wan blue on ice white, with flowing metallic ribbons (v2.4 §12,
  // v2.5 item 3). No rain in light.
  light: {
    radius: "0px",
    background: "#f7faff",
    foreground: "#031846",
    accent: "#005efa",
    accentForeground: "#ffffff",
    backdrop: {
      kind: "ribbons",
      opacity: 0.76,
      driftSeconds: [22, 26],
      sheenSeconds: 18,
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
 * hidden layer is `display: none` and its lazy image is never fetched.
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
      "mx-ribbons-drift-front": `${backdrop.driftSeconds[0]}s`,
      "mx-ribbons-drift-back": `${backdrop.driftSeconds[1]}s`,
      "mx-ribbons-sheen": `${backdrop.sheenSeconds}s`,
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
